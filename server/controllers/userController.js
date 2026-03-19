import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import ErrorResponse from '../utils/errorResponse.js';
import asyncHandler from '../middleware/async.js';

// @desc    Get all users
// @route   GET /api/users
// @access  Private/Admin
export const getUsers = asyncHandler(async (req, res, next) => {
  res.status(200).json({
    success: true,
    count: res.advancedResults.total,
    data: res.advancedResults.data
  });
});

// @desc    Get single user
// @route   GET /api/users/:id
// @access  Private/Admin
export const getUser = asyncHandler(async (req, res, next) => {
  const user = await User.findById(req.params.id);

  if (!user) {
    return next(
      new ErrorResponse(`User not found with id of ${req.params.id}`, 404)
    );
  }

  res.status(200).json({
    success: true,
    data: user
  });
});

// @desc    Create user
// @route   POST /api/users
// @access  Private/Admin
export const createUser = asyncHandler(async (req, res, next) => {
  // Check if email already exists
  const existingUser = await User.findOne({ email: req.body.email });
  if (existingUser) {
    return next(
      new ErrorResponse(`User with email ${req.body.email} already exists`, 400)
    );
  }

  // Validate role
  const validRoles = ['recruiter', 'hr', 'interviewer'];
  if (req.body.role && !validRoles.includes(req.body.role.toLowerCase())) {
    return next(
      new ErrorResponse(`Invalid role. Must be one of: ${validRoles.join(', ')}`, 400)
    );
  }

  // Hash password
  if (req.body.password) {
    const salt = await bcrypt.genSalt(10);
    req.body.password = await bcrypt.hash(req.body.password, salt);
  } else {
    return next(new ErrorResponse('Please provide a password', 400));
  }

  const user = await User.create(req.body);

  // Remove password from response
  user.password = undefined;

  res.status(201).json({
    success: true,
    data: user
  });
});

// @desc    Update user
// @route   PUT /api/users/:id
// @access  Private/Admin
export const updateUser = asyncHandler(async (req, res, next) => {
  let user = await User.findById(req.params.id);

  if (!user) {
    return next(
      new ErrorResponse(`User not found with id of ${req.params.id}`, 404)
    );
  }

  // Don't allow updating admin email
  if (user.email === 'Admin@ATS.in' && req.body.email && req.body.email !== 'Admin@ATS.in') {
    return next(
      new ErrorResponse('Cannot change admin email', 400)
    );
  }

  // If password is being updated and not empty, hash it
  if (req.body.password && req.body.password !== '******') {
    const salt = await bcrypt.genSalt(10);
    req.body.password = await bcrypt.hash(req.body.password, salt);
  } else {
    // Remove password field if it's the masked placeholder or empty
    delete req.body.password;
  }

  user = await User.findByIdAndUpdate(req.params.id, req.body, {
    new: true,
    runValidators: true
  });

  res.status(200).json({
    success: true,
    data: user
  });
});

// @desc    Delete user
// @route   DELETE /api/users/:id
// @access  Private/Admin
export const deleteUser = asyncHandler(async (req, res, next) => {
  const user = await User.findById(req.params.id);

  if (!user) {
    return next(
      new ErrorResponse(`User not found with id of ${req.params.id}`, 404)
    );
  }

  // Prevent deleting the admin user
  if (user.email === 'Admin@ATS.in') {
    return next(
      new ErrorResponse('Cannot delete admin user', 400)
    );
  }

  // Use findByIdAndDelete to remove the user
  await User.findByIdAndDelete(req.params.id);

  res.status(200).json({
    success: true,
    data: {}
  });
});
