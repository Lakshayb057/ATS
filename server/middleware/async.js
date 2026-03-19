import ErrorResponse from '../utils/errorResponse.js';

// Handle async/await errors
const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch((err) => {
    console.error(err);
    next(err);
  });
};

export default asyncHandler;
