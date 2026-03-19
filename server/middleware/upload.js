import multer from "multer";
import ErrorResponse from "../utils/errorResponse.js";

// Configure storage
const storage = multer.memoryStorage();

// File filter to only allow specific file types
const fileFilter = (req, file, cb) => {
  const allowedTypes = [
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'text/plain',
    'application/rtf',
    'application/octet-stream' // For some file types that might not be properly recognized
  ];

  if (allowedTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('Invalid file type. Only PDF, DOC, DOCX, TXT, and RTF files are allowed.'), false);
  }
};

// Configure multer with limits and file filter
const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB limit
    files: 1 // Only allow one file
  }
}).any(); // Accept any file field name

// Middleware to handle the uploaded file
const processUpload = (req, res, next) => {
  // Use multer's any() to handle any file field name
  upload(req, res, (err) => {
    if (err) {
      return handleUploadErrors(err, req, res, next);
    }
    
    // Check if any files were uploaded
    if (!req.files || req.files.length === 0) {
      return next(new ErrorResponse('No file uploaded', 400));
    }
    
    // Attach the first file to req.file for backward compatibility
    req.file = req.files[0];
    next();
  });
};

// Error handling middleware for file uploads
const handleUploadErrors = (err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return next(new ErrorResponse('File size is too large. Maximum size is 10MB.', 413));
    }
    if (err.code === 'LIMIT_UNEXPECTED_FILE') {
      return next(new ErrorResponse('Please upload only one file at a time.', 400));
    }
    return next(new ErrorResponse(`File upload error: ${err.message}`, 400));
  } else if (err) {
    return next(new ErrorResponse(err.message || 'File upload failed', 400));
  }
  next();
};

export { processUpload as upload, handleUploadErrors };
