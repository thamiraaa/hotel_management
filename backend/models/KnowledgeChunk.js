import mongoose from "mongoose";

const knowledgeChunkSchema = new mongoose.Schema({
  tenantId: { type: String, required: true, index: true },
  source: { type: String, required: true, maxlength: 500 },
  text: { type: String, required: true, maxlength: 12000 },
  embedding: { type: [Number], required: true },
}, { timestamps: true, strict: "throw" });

export const KnowledgeChunk = mongoose.model("KnowledgeChunk", knowledgeChunkSchema);
