const AppError = require("./AppError");

function notFound(req, res, next) {
  next(
    new AppError(
      404,
      "NOT_FOUND",
      `Route ${req.method} ${req.originalUrl} not found`,
    ),
  );
}

// Every error leaves the API in this shape:
// { "error": { "code": "...", "message": "...", "details": [{ "field": "...", "message": "..." }] } }
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  let status = 500;
  let code = "INTERNAL_ERROR";
  let message = "Something went wrong on the server";
  let details = [];

  if (err.code === 11000) {
    status = 409;
    code = "DUPLICATE";
    message = "Account already exists. Use the original sign-in method.";
  } else if (err instanceof AppError) {
    ({ status, code, message, details } = err);
  } else if (err.type === "entity.parse.failed") {
    status = 400;
    code = "INVALID_JSON";
    message = "Request body is not valid JSON";
  } else if (err.type === "entity.too.large") {
    status = 413;
    code = "PAYLOAD_TOO_LARGE";
    message = "Request body is too large";
  } else if (err.name === "ValidationError" && err.errors) {
    status = 400;
    code = "VALIDATION_ERROR";
    message = "Validation failed";
    details = Object.values(err.errors).map((e) => ({
      field: e.path,
      message: e.message,
    }));
  } else if (err.name === "CastError") {
    status = 400;
    code = "INVALID_ID";
    message = "Invalid identifier";
  }

  if (status === 500) console.error(err); // log for the developer, never send the stack to the client
  res.status(status).json({ error: { code, message, details } });
}

module.exports = { notFound, errorHandler };
