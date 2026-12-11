import { AppError } from "../utils/errors.js";

export function validate(schema, source = "body") {
  return (req, _res, next) => {
    const parsed = schema.safeParse(req[source]);
    if (!parsed.success) {
      const message = parsed.error.issues.map((issue) => `${issue.path.join(".")}: ${issue.message}`).join("; ");
      return next(new AppError(message, 400));
    }
    if (source === "query") req.validatedQuery = parsed.data;
    else req[source] = parsed.data;
    return next();
  };
}
