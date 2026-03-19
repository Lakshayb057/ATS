import multer from 'multer';
import path from 'path';
import { fileURLToPath } from 'url';
import AppError from '../utils/appError.js';
import logger from '../utils/logger.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Set storage engine
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const uploadPath = path.join(process.cwd(), process.env.FILE_UPLOAD_PATH || 'uploads');
    cb(null, uploadPath);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    const ext = path.extname(file.originalname).toLowerCase();
    cb(null, `${file.fieldname}-${uniqueSuffix}${ext}`);
  },
});

// Check file type
const fileFilter = (req, file, cb) => {
  const filetypes = /jpeg|jpg|png|pdf|doc|docx/;
  const extname = path.extname(file.originalname).toLowerCase();
  const mimetype = file.mimetype;

  if (filetypes.test(extname) && filetypes.test(mimetype)) {
    return cb(null, true);
  } else {
    cb(new AppError('Only document files (PDF, DOC, DOCX) and images (JPEG, JPG, PNG) are allowed!', 400), false);
  }
};

// Initialize upload
const upload = multer({
  storage,
  limits: {
    fileSize: (process.env.MAX_FILE_UPLOAD || 10) * 1024 * 1024, // 10MB default
  },
  fileFilter,
});

// Middleware to handle file uploads
const uploadFile = (fieldName) => {
  return (req, res, next) => {
    const uploadSingle = upload.single(fieldName);
    
    uploadSingle(req, res, (err) => {
      if (err) {
        logger.error(`File upload error: ${err.message}`);
        
        if (err.code === 'LIMIT_FILE_SIZE') {
          return next(new AppError('File size is too large. Maximum size is 10MB.', 400));
        }
        
        if (err.code === 'LIMIT_UNEXPECTED_FILE') {
          return next(new AppError(`Unexpected field: ${err.field}`, 400));
        }
        
        return next(new AppError(err.message, 400));
      }
      
      next();
    });
  };
};

// Middleware to handle multiple file uploads
const uploadFiles = (fieldName, maxCount = 5) => {
  return (req, res, next) => {
    const uploadMultiple = upload.array(fieldName, maxCount);
    
    uploadMultiple(req, res, (err) => {
      if (err) {
        logger.error(`Multiple files upload error: ${err.message}`);
        
        if (err.code === 'LIMIT_FILE_SIZE') {
          return next(new AppError('One or more files exceed the size limit of 10MB.', 400));
        }
        
        if (err.code === 'LIMIT_UNEXPECTED_FILE') {
          return next(new AppError(`Unexpected field: ${err.field}`, 400));
        }
        
        if (err.code === 'LIMIT_FILE_COUNT') {
          return next(new AppError(`Maximum ${maxCount} files are allowed to upload.`, 400));
        }
        
        return next(new AppError(err.message, 400));
      }
      
      next();
    });
  };
};

export { uploadFile, uploadFiles };
