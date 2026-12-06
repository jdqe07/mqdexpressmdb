const errorHandler = (err, req, res, next) => {
  // CUSTOM CLIENT VALIDATION ERROR
  if (err.statusCode && err.statusCode >= 400 && err.statusCode < 500) {
    return res.status(err.statusCode).json({
      message: err.message
    });
  }

  // INVALID MONGODB ID
  if (err.name === 'CastError') {
    return res.status(400).json({
      message: 'Invalid resource ID'
    });
  }

  // MONGOOSE VALIDATION ERROR
  if (err.name === 'ValidationError') {
    return res.status(400).json({
      message: 'Validation failed',
      error: Object.values(err.errors).map((item) => item.message).join(' ')
    });
  }

  // DUPLICATE KEY ERROR
  if (err.code === 11000) {
    return res.status(409).json({
      message: 'Duplicate value is not allowed'
    });
  }

  // INVALID JSON BODY
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({
      message: 'Request body must contain valid JSON.'
    });
  }

  // PAYLOAD TOO LARGE
  if (err.status === 413) {
    return res.status(413).json({
      message: 'Request is too large.'
    });
  }

  console.error(err);

  // DEFAULT SERVER ERROR
  res.status(500).json({
    message: 'Internal server error'
  });
};

module.exports = errorHandler;
