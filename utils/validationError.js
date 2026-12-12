
class ValidationError extends Error {
    constructor(errors, message = "Please correct the highlighted fields.") {
        super(message);

        this.name = "ValidationError";
        this.statusCode = 400;
        this.errors = errors;
    }
}

module.exports = ValidationError;
