import Joi from 'joi';
import AppError from '../utils/appError.js';

export const validate = (schema) => (req, res, next) => {
  const { error } = schema.validate(req.body, { abortEarly: false });
  if (error) {
    const message = error.details.map((detail) => detail.message).join(', ');
    return next(new AppError(message, 400));
  }
  next();
};

export const validateParams = (schema) => (req, res, next) => {
  const { error } = schema.validate(req.params);
  if (error) {
    const message = error.details.map((detail) => detail.message).join(', ');
    return next(new AppError(message, 400));
  }
  next();
};

export const validateQuery = (schema) => (req, res, next) => {
  const { error } = schema.validate(req.query);
  if (error) {
    const message = error.details.map((detail) => detail.message).join(', ');
    return next(new AppError(message, 400));
  }
  next();
};
