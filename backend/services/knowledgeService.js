import { randomUUID } from "node:crypto";
import { config } from "../config.js";
import { KnowledgeChunk } from "../models/KnowledgeChunk.js";
import { AppError } from "../utils/errors.js";
import { assertAllowedOutboundUrl } from "../utils/outboundAllowlist.js";

function hasEmbeddingConfig() {
  return Boolean(config.EMBEDDING_API_KEY && config.EMBEDDING_PROVIDER && config.EMBEDDING_MODEL);
}

function hasPineconeConfig() {
  return Boolean(config.PINECONE_API_KEY && config.PINECONE_INDEX_HOST);
}

function pineconeBaseUrl() {
  // WAPT B.10: only official HTTPS *.pinecone.io index hosts are allowed.
  return assertAllowedOutboundUrl(config.PINECONE_INDEX_HOST, [], {
    allowSubdomainSuffixes: [".pinecone.io"],
  }).replace(/\/$/, "");
}

async function embeddingFor(text) {
  const key = config.EMBEDDING_API_KEY;
  const provider = config.EMBEDDING_PROVIDER;
  const model = config.EMBEDDING_MODEL;
  if (!key || !provider || !model) throw new AppError("Embeddings are not configured", 503);
  const isOpenAI = provider === "openai";
  const endpoint = isOpenAI
    ? assertAllowedOutboundUrl("https://api.openai.com/v1/embeddings", ["api.openai.com"])
    : assertAllowedOutboundUrl(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:embedContent?key=${encodeURIComponent(key)}`,
      ["generativelanguage.googleapis.com"],
    );
  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(isOpenAI ? { authorization: `Bearer ${key}` } : {}),
    },
    body: JSON.stringify(isOpenAI
      ? { model, input: text }
      : { model: `models/${model}`, content: { parts: [{ text }] } }),
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new AppError(`Embedding provider request failed (${response.status})`, 502);
  const result = await response.json();
  const vector = isOpenAI ? result.data?.[0]?.embedding : result.embedding?.values;
  if (!Array.isArray(vector) || vector.length === 0) throw new AppError("Embedding provider returned no vector", 502);
  if (vector.length !== config.VECTOR_DIMENSIONS) {
    throw new AppError(`Embedding dimension mismatch: expected ${config.VECTOR_DIMENSIONS}, received ${vector.length}`, 502);
  }
  return vector;
}

function cosineSimilarity(a, b) {
  if (!a?.length || !b?.length || a.length !== b.length) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i += 1) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  return normA && normB ? dot / (Math.sqrt(normA) * Math.sqrt(normB)) : 0;
}

function keywordScore(question, text) {
  const tokens = question.toLowerCase().split(/\W+/).filter((word) => word.length > 2);
  if (!tokens.length) return 0;
  const hay = text.toLowerCase();
  const hits = tokens.filter((token) => hay.includes(token)).length;
  return hits / tokens.length;
}

export async function addKnowledgeSource(source, text, tenantId) {
  const paragraphs = text.match(/[\s\S]{1,900}(?:\s|$)/g) || [];
  if (!paragraphs.length) throw new AppError("Knowledge source has no text");

  const useEmbeddings = hasEmbeddingConfig();
  const usePinecone = useEmbeddings && hasPineconeConfig();
  const documents = [];
  const pineconeVectors = [];

  for (const paragraph of paragraphs) {
    const clean = paragraph.trim();
    if (!clean) continue;
    const embedding = useEmbeddings ? await embeddingFor(clean) : [];
    const chunkId = `${tenantId}-${randomUUID()}`;
    documents.push({ tenantId, source, text: clean, embedding });
    if (usePinecone) {
      pineconeVectors.push({
        id: chunkId,
        values: embedding,
        metadata: { tenantId, source, text: clean },
      });
    }
  }

  if (!documents.length) throw new AppError("Knowledge source has no text");

  if (usePinecone) {
    // WAPT F: upsert vectors into a tenant-isolated Pinecone namespace with tenantId metadata.
    const host = pineconeBaseUrl();
    const namespace = config.PINECONE_NAMESPACE || tenantId;
    const response = await fetch(`${host}/vectors/upsert`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "Api-Key": config.PINECONE_API_KEY,
      },
      body: JSON.stringify({ vectors: pineconeVectors, namespace }),
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) throw new AppError(`Pinecone upsert failed (${response.status})`, 502);
  }

  await KnowledgeChunk.insertMany(documents);
  return documents.length;
}

export async function retrieveKnowledge(question, tenantId) {
  const useEmbeddings = hasEmbeddingConfig();

  // 1. Pinecone RAG path with mandatory tenantId filter (WAPT F)
  if (useEmbeddings && hasPineconeConfig()) {
    const embedding = await embeddingFor(question);
    const host = pineconeBaseUrl();
    const namespace = config.PINECONE_NAMESPACE || tenantId;
    const response = await fetch(`${host}/query`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "Api-Key": config.PINECONE_API_KEY,
      },
      body: JSON.stringify({
        namespace,
        vector: embedding,
        topK: 5,
        includeMetadata: true,
        filter: { tenantId: { $eq: tenantId } },
      }),
      signal: AbortSignal.timeout(15000),
    });
    if (!response.ok) throw new AppError(`Pinecone query failed (${response.status})`, 502);
    const data = await response.json();
    return (data.matches || [])
      .filter((match) => match.metadata?.tenantId === tenantId && match.metadata?.text)
      .map((match) => ({
        source: match.metadata.source || "Hotel policy",
        text: match.metadata.text,
        score: Number(match.score || 0),
      }));
  }

  // 2. MongoDB Atlas Vector Search path (with local cosine fallback when index is absent)
  if (useEmbeddings) {
    const embedding = await embeddingFor(question);
    try {
      const results = await KnowledgeChunk.aggregate([
        {
          $vectorSearch: {
            index: config.MONGODB_VECTOR_INDEX,
            path: "embedding",
            queryVector: embedding,
            numCandidates: 50,
            limit: 5,
            filter: { tenantId },
          },
        },
        { $project: { _id: 0, text: 1, source: 1, score: { $meta: "vectorSearchScore" } } },
      ]);
      if (results.length) return results;
    } catch {
      // Fall through to in-process tenant-filtered cosine similarity on standalone MongoDB
    }
    const chunks = await KnowledgeChunk.find({ tenantId }).lean();
    return chunks
      .map((chunk) => ({
        source: chunk.source,
        text: chunk.text,
        score: cosineSimilarity(embedding, chunk.embedding),
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 5);
  }

  // 3. Tenant-filtered local keyword RAG fallback when external embedding keys are not set
  const chunks = await KnowledgeChunk.find({ tenantId }).select("source text").lean();
  return chunks
    .map((chunk) => ({
      source: chunk.source,
      text: chunk.text,
      score: keywordScore(question, `${chunk.source} ${chunk.text}`),
    }))
    .filter((chunk) => chunk.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);
}

export async function listKnowledgeSources(tenantId) {
  return KnowledgeChunk.aggregate([
    { $match: { tenantId } },
    { $group: { _id: "$source", chunks: { $sum: 1 }, updatedAt: { $max: "$updatedAt" } } },
    { $project: { _id: 0, source: "$_id", chunks: 1, updatedAt: 1 } },
    { $sort: { updatedAt: -1 } },
  ]);
}

export async function deleteKnowledgeSource(source, tenantId) {
  if (hasPineconeConfig()) {
    const host = pineconeBaseUrl();
    const namespace = config.PINECONE_NAMESPACE || tenantId;
    await fetch(`${host}/vectors/delete`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "Api-Key": config.PINECONE_API_KEY,
      },
      body: JSON.stringify({
        namespace,
        filter: { tenantId: { $eq: tenantId }, source: { $eq: source } },
      }),
      signal: AbortSignal.timeout(15000),
    });
  }
  const result = await KnowledgeChunk.deleteMany({ tenantId, source });
  return result.deletedCount;
}
