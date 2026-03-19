import express from 'express';
import { 
  parseResume, 
  createCandidateFromResume 
} from '../controllers/resumeController.js';
import { protect } from '../middleware/auth.js';
import { 
  resumeUpload as parseResumeUpload,
  candidateUpload as createCandidateUpload 
} from '../config/upload.js';

const router = express.Router();

// Apply authentication middleware to all routes
router.use(protect);

/**
 * @route   POST /api/resume/parse
 * @desc    Parse resume file
 * @access  Private
 * @param   {file} file - Resume file (PDF, DOC, DOCX, TXT)
 */
router.post('/parse', 
  // File upload middleware with error handling
  (req, res, next) => {
    const handleUpload = parseResumeUpload.single('resume');
    
    handleUpload(req, res, (err) => {
      if (err) {
        let errorMessage = 'Error uploading file';
        if (err.code === 'LIMIT_FILE_SIZE') {
          errorMessage = 'File size too large. Maximum size is 10MB.';
        } else if (err.code === 'LIMIT_FILE_TYPE') {
          errorMessage = 'Invalid file type. Please upload PDF, DOC, DOCX, or TXT files.';
        }
        return res.status(400).json({ 
          success: false, 
          error: errorMessage 
        });
      }
      
      if (!req.file) {
        return res.status(400).json({
          success: false,
          error: 'No file uploaded'
        });
      }
      
      next();
    });
  },
  async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({
          success: false,
          error: 'No file provided'
        });
      }

      const parsedData = await parseResume(req.file.path);
      
      // Clean up the uploaded file after processing
      if (req.file.path && fs.existsSync(req.file.path)) {
        fs.unlinkSync(req.file.path);
      }

      res.status(200).json({
        success: true,
        data: parsedData
      });
    } catch (error) {
      console.error('Error parsing resume:', error);
      
      // Clean up in case of error
      if (req.file?.path && fs.existsSync(req.file.path)) {
        fs.unlinkSync(req.file.path);
      }

      const statusCode = error.statusCode || 500;
      res.status(statusCode).json({
        success: false,
        error: error.message || 'Error processing resume'
      });
    }
  }
);

/**
 * @route   POST /api/resume/candidate
 * @desc    Create candidate from parsed resume
 * @access  Private
 * @param   {Object} body - Candidate data from parsed resume
 */
router.post(
  '/candidate',
  createCandidateUpload,
  async (req, res) => {
    try {
      const candidateData = {
        ...req.body,
        resume: req.files?.resume?.[0]?.path || null,
        profilePicture: req.files?.profilePicture?.[0]?.path || null
      };

      const candidate = await createCandidateFromResume(candidateData);
      
      res.status(201).json({
        success: true,
        data: candidate
      });
    } catch (error) {
      console.error('Error creating candidate:', error);
      
      // Clean up uploaded file if there was an error
      if (req.files?.resume?.[0]?.path && fs.existsSync(req.files.resume[0].path)) {
        fs.unlinkSync(req.files.resume[0].path);
      }
      if (req.files?.profilePicture?.[0]?.path && fs.existsSync(req.files.profilePicture[0].path)) {
        fs.unlinkSync(req.files.profilePicture[0].path);
        fs.unlinkSync(req.file.path);
      }

      const statusCode = error.statusCode || 500;
      res.status(statusCode).json({
        success: false,
        error: error.message || 'Error creating candidate'
      });
    }
  }
);

// Add a health check endpoint
router.get('/health', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Resume API is running'
  });
});

export default router;