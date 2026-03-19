import fs from 'fs';
import path from 'path';
import Candidate from '../models/Candidate.js';
import ErrorResponse from '../utils/errorResponse.js';
import asyncHandler from '../middleware/async.js';
import { extractCandidateDataFromAffinda } from '../utils/resumeParser.js';

// @desc    Get all candidates
// @route   GET /api/v1/candidates
// @access  Private
export const getCandidates = asyncHandler(async (req, res, next) => {
  // Copy req.query
  const reqQuery = { ...req.query };

  // Fields to exclude
  const removeFields = ['select', 'sort', 'page', 'limit'];

  // Loop over removeFields and delete them from reqQuery
  removeFields.forEach(param => delete reqQuery[param]);

  // Create query string
  let queryStr = JSON.stringify(reqQuery);

  // Create operators ($gt, $gte, etc)
  queryStr = queryStr.replace(/\b(gt|gte|lt|lte|in)\b/g, match => `$${match}`);

  // Finding resource
  let query = Candidate.find(JSON.parse(queryStr));

  // Select Fields
  if (req.query.select) {
    const fields = req.query.select.split(',').join(' ');
    query = query.select(fields);
  }

  // Sort
  if (req.query.sort) {
    const sortBy = req.query.sort.split(',').join(' ');
    query = query.sort(sortBy);
  } else {
    query = query.sort('-createdAt');
  }

  // Pagination
  const page = parseInt(req.query.page, 10) || 1;
  const limit = parseInt(req.query.limit, 10) || 25;
  const startIndex = (page - 1) * limit;
  const endIndex = page * limit;
  const total = await Candidate.countDocuments(JSON.parse(queryStr));

  query = query.skip(startIndex).limit(limit);

  // Executing query
  const candidates = await query;

  // Pagination result
  const pagination = {};

  if (endIndex < total) {
    pagination.next = {
      page: page + 1,
      limit
    };
  }

  if (startIndex > 0) {
    pagination.prev = {
      page: page - 1,
      limit
    };
  }

  res.status(200).json({
    success: true,
    count: candidates.length,
    pagination,
    data: candidates
  });
});

// @desc    Create new candidate
// @route   POST /api/v1/candidates
// @access  Private
export const createCandidate = asyncHandler(async (req, res, next) => {
  // Add user to req.body
  req.body.createdBy = req.user.id;
  
  const candidate = await Candidate.create(req.body);
  
  res.status(201).json({
    success: true,
    data: candidate
  });
});

// @desc    Get single candidate
// @route   GET /api/v1/candidates/:id
// @access  Private
export const getCandidate = asyncHandler(async (req, res, next) => {
  const candidate = await Candidate.findById(req.params.id);

  if (!candidate) {
    return next(
      new ErrorResponse(`Candidate not found with id of ${req.params.id}`, 404)
    );
  }

  res.status(200).json({
    success: true,
    data: candidate
  });
});

// @desc    Upload resume for candidate
// @route   POST /api/v1/candidates/upload
// @access  Private
export const uploadResume = asyncHandler(async (req, res, next) => {
  if (!req.files) {
    return next(new ErrorResponse('Please upload a file', 400));
  }

  const file = req.files.file;

  // Check if file is a PDF, DOC, or DOCX
  const fileTypes = ['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'];
  if (!fileTypes.includes(file.mimetype)) {
    return next(new ErrorResponse('Please upload a PDF, DOC, or DOCX file', 400));
  }

  // Check file size
  const maxSize = 5 * 1024 * 1024; // 5MB
  if (file.size > maxSize) {
    return next(new ErrorResponse('File size must be less than 5MB', 400));
  }

  // Create custom filename
  file.name = `resume_${Date.now()}${path.parse(file.name).ext}`;

  // Upload file to the server
  file.mv(`${process.env.FILE_UPLOAD_PATH}/${file.name}`, async err => {
    if (err) {
      console.error(err);
      return next(new ErrorResponse('Problem with file upload', 500));
    }

    // Create or update candidate with resume file info
    let candidate;
    
    if (req.params.id) {
      // Update existing candidate
      candidate = await Candidate.findByIdAndUpdate(
        req.params.id,
        {
          resumeFile: {
            fileName: file.name,
            fileSize: file.size,
            fileType: file.mimetype,
            uploadedAt: Date.now()
          },
          updatedBy: req.user.id
        },
        {
          new: true,
          runValidators: true
        }
      );
    } else {
      // Create new candidate with resume
      candidate = await Candidate.create({
        resumeFile: {
          fileName: file.name,
          fileSize: file.size,
          fileType: file.mimetype,
          uploadedAt: Date.now()
        },
        createdBy: req.user.id,
        source: 'resume_upload',
        status: 'new'
      });
    }

    res.status(200).json({
      success: true,
      data: {
        fileName: file.name,
        fileSize: file.size,
        fileType: file.mimetype,
        candidateId: candidate._id
      }
    });
  });
});

// @desc    Parse resume and extract candidate data
// @route   POST /api/v1/candidates/parse-resume
// @access  Private
export const parseResume = asyncHandler(async (req, res, next) => {
  if (!req.files) {
    return next(new ErrorResponse('Please upload a file', 400));
  }

  const file = req.files.file;

  try {
    // Parse the resume file
    const extractedData = await extractCandidateDataFromAffinda(file);
    
    // Create or update candidate with extracted data
    const candidateData = {
      ...extractedData,
      resumeFile: {
        fileName: file.name,
        fileSize: file.size,
        fileType: file.mimetype,
        uploadedAt: Date.now()
      },
      createdBy: req.user.id,
      source: 'resume_upload',
      status: 'new'
    };

    // Check if candidate already exists (by email or phone)
    let candidate;
    const existingCandidate = await Candidate.findOne({
      $or: [
        { email: { $ne: '', $eq: candidateData.email } },
        { phone: { $ne: '', $eq: candidateData.phone } }
      ].filter(condition => Object.values(condition)[0].$eq)
    });

    if (existingCandidate) {
      // Update existing candidate
      candidate = await Candidate.findByIdAndUpdate(
        existingCandidate._id,
        { $set: candidateData },
        { new: true, runValidators: true }
      );
    } else {
      // Create new candidate
      candidate = await Candidate.create(candidateData);
    }

    res.status(200).json({
      success: true,
      data: candidate
    });
  } catch (error) {
    console.error('Error parsing resume:', error);
    return next(new ErrorResponse('Error parsing resume file', 500));
  }
});

// @desc    Update candidate
// @route   PUT /api/v1/candidates/:id
// @access  Private
export const updateCandidate = asyncHandler(async (req, res, next) => {
  let candidate = await Candidate.findById(req.params.id);

  if (!candidate) {
    return next(
      new ErrorResponse(`Candidate not found with id of ${req.params.id}`, 404)
    );
  }

  candidate = await Candidate.findByIdAndUpdate(req.params.id, req.body, {
    new: true,
    runValidators: true
  });

  res.status(200).json({
    success: true,
    data: candidate
  });
});

// @desc    Delete candidate
// @route   DELETE /api/v1/candidates/:id
// @access  Private
export const deleteCandidate = asyncHandler(async (req, res, next) => {
  const candidate = await Candidate.findById(req.params.id);

  if (!candidate) {
    return next(
      new ErrorResponse(`Candidate not found with id of ${req.params.id}`, 404)
    );
  }

  await candidate.remove();

  res.status(200).json({
    success: true,
    data: {}
  });
});
