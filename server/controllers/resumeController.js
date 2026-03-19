import path from 'path';
import fs from 'fs';
import { v4 as uuidv4 } from 'uuid';
import Candidate from '../models/Candidate.js';
import ErrorResponse from '../utils/errorResponse.js';
import asyncHandler from '../middleware/async.js';
import { parseResume as parseResumeWithAffinda } from '../services/affindaService.js';

// Ensure uploads directory exists
const UPLOAD_DIR = path.join(process.cwd(), 'uploads');
if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

// @desc    Parse resume using Affinda API
// @route   POST /api/resume/parse
// @access  Private
export const parseResume = asyncHandler(async (req, res, next) => {
  let filePath;
  
  try {
    if (!req.file) {
      return next(new ErrorResponse('Please upload a file', 400));
    }

    filePath = req.file.path;
    
    // Ensure the file exists
    if (!fs.existsSync(filePath)) {
      return next(new ErrorResponse('Uploaded file not found', 400));
    }
    
    try {
      console.log('Starting resume parsing with Affinda...');
      const candidateData = await parseResumeWithAffinda(filePath);
      
      // Add createdBy field
      candidateData.createdBy = req.user.id;
      
      // Add file information to documents
      candidateData.documents = [{
        name: req.file.originalname,
        path: filePath,
        type: 'resume',
        uploadDate: new Date()
      }];

      return res.status(200).json({
        success: true,
        data: candidateData
      });
    } catch (parseError) {
      console.error('Error parsing resume with Affinda:', {
        message: parseError.message,
        stack: parseError.stack
      });
      
      // Return a more specific error message
      const errorMessage = parseError.response?.data?.message || 
                          parseError.message || 
                          'Error parsing resume. The file might be corrupted or in an unsupported format.';
      
      return next(new ErrorResponse(errorMessage, parseError.statusCode || 400));
    }
  } catch (error) {
    console.error('Unexpected error in parseResume:', error);
    return next(new ErrorResponse('An unexpected error occurred', 500));
  } finally {
    // Always clean up the uploaded file
    if (filePath && fs.existsSync(filePath)) {
      try {
        await fs.promises.unlink(filePath);
      } catch (unlinkError) {
        console.error('Error cleaning up temporary file:', unlinkError);
      }
    }
  }
});

// @desc    Create candidate from parsed resume
// @route   POST /api/resume/candidate
// @access  Private
export const createCandidateFromResume = asyncHandler(async (req, res, next) => {
  const candidateData = req.body;

  try {
    // Check if candidate with this email already exists
    if (candidateData.email) {
      const existingCandidate = await Candidate.findOne({ email: candidateData.email });
      if (existingCandidate) {
        return next(
          new ErrorResponse(
            `Candidate with email ${candidateData.email} already exists`,
            400
          )
        );
      }
    }

    // Handle file upload if present in the request
    if (req.files?.resume) {
      const resumeFile = req.files.resume[0];
      const fileExt = path.extname(resumeFile.originalname).toLowerCase();
      const fileName = `${uuidv4()}${fileExt}`;
      const filePath = path.join('uploads', 'resumes', fileName);
      
      // Ensure the directory exists
      const dir = path.dirname(filePath);
      if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
      }
      
      // Move the file to the uploads directory
      await fs.promises.rename(resumeFile.path, filePath);
      
      // Add file information to documents
      candidateData.documents = candidateData.documents || [];
      candidateData.documents.push({
        name: resumeFile.originalname,
        path: filePath,
        type: 'resume',
        uploadDate: new Date()
      });
      
      // Parse the resume if not already parsed
      if (!candidateData.parsedFromResume) {
        const parsedData = await parseResumeWithAffinda(filePath);
        
        // Merge parsed data with existing data (don't override existing fields)
        Object.keys(parsedData).forEach(key => {
          if (!candidateData[key] || (Array.isArray(candidateData[key]) && candidateData[key].length === 0)) {
            candidateData[key] = parsedData[key];
          }
        });
        
        candidateData.parsedFromResume = true;
      }
    }

    // Set default status if not provided
    if (!candidateData.status) {
      candidateData.status = 'new';
      candidateData.currentStage = 'initial_contact';
    }

    // Set source if not provided
    if (!candidateData.source) {
      candidateData.source = 'resume_upload';
    }

    // Create candidate
    const candidate = await Candidate.create(candidateData);

    res.status(201).json({
      success: true,
      data: candidate
    });
  } catch (error) {
    console.error('Error creating candidate:', error);
    
    // Clean up uploaded files in case of error
    if (req.files?.resume) {
      const resumeFile = req.files.resume[0];
      if (resumeFile?.path && fs.existsSync(resumeFile.path)) {
        fs.unlink(resumeFile.path, (err) => {
          if (err) console.error('Error cleaning up file after error:', err);
        });
      }
    }
    
    return next(
      new ErrorResponse(
        error.message || 'Error creating candidate. Please try again.',
        error.statusCode || 500
      )
    );
  }
});
