// A small error class so controllers can say "400, here is what is wrong".
class AppError extends Error {
  constructor(status, code, message, details = []) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details; // [{ field, message }]
  }
}
module.exports = AppError;
