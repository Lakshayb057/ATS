// In parseResume.js - Fixed extraction function
import express from 'express';
import multer from 'multer';
import FormData from 'form-data';
import fs from 'fs';
import axios from 'axios';
import { protect } from '../middleware/auth.js';
import dotenv from 'dotenv';

// Import models
import Candidate from '../models/Candidate.js';

// Load environment variables
dotenv.config();

export const router = express.Router();

// Configuration with better environment variable handling
const RAW_API_KEY = process.env.AFFINDA_API_KEY || '';
const WORKSPACE_ID = process.env.AFFINDA_WORKSPACE_ID || '';

// Log configuration status
console.log('Affinda Configuration Status:', {
  hasApiKey: !!RAW_API_KEY,
  hasWorkspaceId: !!WORKSPACE_ID,
  nodeEnv: process.env.NODE_ENV,
  workspaceId: WORKSPACE_ID
});

if (!RAW_API_KEY || !WORKSPACE_ID) {
  console.error('Affinda API is not properly configured. Check your environment variables.');
}

// Clean API key (remove 'Bearer ' prefix if present)
const cleanApiKey = RAW_API_KEY.replace(/^Bearer\s*/i, '');
const AUTH_HEADER = `Bearer ${cleanApiKey}`;
const AFFINDA_CONFIGURED = cleanApiKey && WORKSPACE_ID;

// Configure multer for file uploads
const upload = multer({ 
  dest: 'uploads/',
  limits: { 
    fileSize: 10 * 1024 * 1024, // 10MB limit
    files: 1
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = [
      'application/pdf',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'image/png',
      'image/jpeg'
    ];
    
    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type. Only PDF, DOC, DOCX, PNG, or JPG files are allowed.'), false);
    }
  }
});

// Add authentication middleware
router.use(protect);

// Test endpoint to verify Affinda configuration
router.get('/test-affinda', async (req, res) => {
  if (!AFFINDA_CONFIGURED) {
    return res.status(500).json({
      success: false,
      message: 'Affinda API is not properly configured',
      config: {
        hasApiKey: !!RAW_API_KEY,
        hasWorkspaceId: !!WORKSPACE_ID,
        nodeEnv: process.env.NODE_ENV
      }
    });
  }

  try {
    const response = await axios.get('https://api.affinda.com/v2/workspaces', {
      headers: {
        'Authorization': AUTH_HEADER,
        'Content-Type': 'application/json'
      }
    });
    
    res.status(200).json({
      success: true,
      message: 'Affinda API is working',
      workspaces: response.data
    });
  } catch (error) {
    console.error('Affinda API test error:', {
      message: error.message,
      response: error.response?.data,
      status: error.response?.status
    });
    
    res.status(500).json({
      success: false,
      message: 'Error connecting to Affinda API',
      error: error.message,
      details: error.response?.data || {}
    });
  }
});

/**
 * Helper function to extract and format data from Affinda API response
 */
const extractCandidateDataFromAffinda = (affindaData) => {
  const data = affindaData.data || {};
  
  // Log the data structure for debugging
  console.log('Affinda data keys:', Object.keys(data));
  console.log('Raw text preview:', data.rawText?.substring(0, 500) + '...');
  
  // Extract basic information from the correct fields
  let firstName = '';
  let lastName = '';
  let email = '';
  let phone = '';
  let location = '';
  let summary = '';
  let currentJobTitle = '';
  
  // Name extraction from candidateName
  const candidateName = data.candidateName?.raw || data.candidateName || '';
  console.log('Candidate name from Affinda:', candidateName);
  
  if (candidateName) {
    const nameParts = candidateName.trim().split(/\s+/);
    if (nameParts.length >= 2) {
      firstName = nameParts[0];
      lastName = nameParts.slice(1).join(' ');
    } else if (nameParts.length === 1) {
      firstName = nameParts[0];
      lastName = '';
    }
  }
  
  // If still no name, try to extract from rawText (first line)
  if (!firstName && !lastName && data.rawText) {
    const lines = data.rawText.split('\n');
    const firstLine = lines[0]?.trim();
    if (firstLine && !firstLine.includes('@') && !firstLine.includes('http') && 
        !firstLine.includes('linkedin') && !firstLine.includes('github') &&
        firstLine.length > 2 && firstLine.length < 50) {
      const nameParts = firstLine.split(/\s+/);
      if (nameParts.length >= 2) {
        firstName = nameParts[0];
        lastName = nameParts.slice(1).join(' ');
      } else if (nameParts.length === 1) {
        firstName = nameParts[0];
      }
    }
  }
  
  // Email extraction
  const emailData = data.email || {};
  if (emailData.value) {
    email = emailData.value;
  } else if (typeof emailData === 'string') {
    email = emailData;
  }
  
  // Phone extraction
  const phoneData = data.phoneNumber || {};
  if (phoneData.value) {
    phone = phoneData.value;
  } else if (typeof phoneData === 'string') {
    phone = phoneData;
  }
  
  // Location extraction
  const locationData = data.location || {};
  if (locationData.raw) {
    location = locationData.raw;
  } else if (typeof locationData === 'string') {
    location = locationData;
  }
  
  // Summary/Objective extraction
  const objective = data.objective || {};
  const summaryData = data.summary || {};
  
  if (summaryData.raw) {
    summary = summaryData.raw;
  } else if (objective.raw) {
    summary = objective.raw;
  } else if (typeof summaryData === 'string') {
    summary = summaryData;
  } else if (typeof objective === 'string') {
    summary = objective;
  }
  
  // Current job title extraction - look for most recent work experience
  if (data.workExperience && Array.isArray(data.workExperience) && data.workExperience.length > 0) {
    // Sort by dates to find most recent
    const sortedExperience = [...data.workExperience].sort((a, b) => {
      const dateA = a.dates?.startDate ? new Date(a.dates.startDate) : new Date(0);
      const dateB = b.dates?.startDate ? new Date(b.dates.startDate) : new Date(0);
      return dateB - dateA; // Most recent first
    });
    
    const mostRecent = sortedExperience[0];
    currentJobTitle = mostRecent.jobTitle || '';
  }
  
  // Extract skills from the skill field
  const skills = [];
  const softwareSkills = [];
  const languages = [];
  
  if (data.skill && Array.isArray(data.skill)) {
    data.skill.forEach(skillItem => {
      const skillName = skillItem.name || '';
      if (skillName) {
        skills.push(skillName);
      }
    });
  }
  
  // Also extract from prediction.extractedData if available
  if (data.prediction?.extractedData) {
    data.prediction.extractedData.forEach(item => {
      if (item.parsed?.name) {
        const skillName = item.parsed.name;
        if (item.isLanguage) {
          languages.push(skillName);
        } else if (item.isSoftware || item.parsed?.isSoftware) {
          softwareSkills.push(skillName);
        } else {
          skills.push(skillName);
        }
      }
    });
  }
  
  // Extract languages from language field
  if (data.language && Array.isArray(data.language)) {
    data.language.forEach(lang => {
      if (lang.name) {
        languages.push(lang.name);
      }
    });
  }
  
  // Extract work experience
  const experience = [];
  if (data.workExperience && Array.isArray(data.workExperience)) {
    data.workExperience.forEach(exp => {
      experience.push({
        company: exp.organization || 'Unknown Company',
        title: exp.jobTitle || 'Unknown Position',
        startDate: exp.dates?.startDate || '',
        endDate: exp.dates?.endDate || '',
        description: exp.description || '',
        isCurrent: exp.isCurrent || false,
        location: exp.location || ''
      });
    });
  }
  
  // Extract education
  const education = [];
  if (data.education && Array.isArray(data.education)) {
    data.education.forEach(edu => {
      education.push({
        institution: edu.organization || 'Unknown Institution',
        degree: edu.accreditation?.education || 'Unknown Degree',
        field: edu.fieldOfStudy || '',
        startDate: edu.dates?.startDate || '',
        endDate: edu.dates?.endDate || '',
        isCurrent: edu.isCurrent || false,
        location: edu.location || ''
      });
    });
  }
  
  // Clean up extracted values
  const cleanFirstName = firstName.trim();
  const cleanLastName = lastName.trim();
  const cleanEmail = email.trim().toLowerCase();
  const cleanPhone = phone.trim();
  const cleanLocation = location.trim();
  const cleanSummary = summary.trim();
  const cleanCurrentJobTitle = currentJobTitle.trim();
  
  // Generate fallback values if needed
  const finalFirstName = cleanFirstName || 'Unknown';
  const finalLastName = cleanLastName || 'Candidate';
  let finalEmail = cleanEmail || `unknown_${Date.now()}@example.com`;
  const finalPhone = cleanPhone || '+0000000000';
  
  // Extract email from rawText if not found in email field
  if (!cleanEmail || cleanEmail === 'unknown@example.com') {
    const emailRegex = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/;
    const emailMatch = data.rawText?.match(emailRegex);
    if (emailMatch) {
      finalEmail = emailMatch[0].toLowerCase();
    }
  }
  
  // Extract phone from rawText if not found in phone field
  let finalPhoneFromText = finalPhone;
  if (!cleanPhone || cleanPhone === '+0000000000') {
    const phoneRegex = /[\+]?[1-9][\d\s\-\(\)\.]{7,}\d/g;
    const phoneMatches = data.rawText?.match(phoneRegex);
    if (phoneMatches && phoneMatches.length > 0) {
      finalPhoneFromText = phoneMatches[0].replace(/\s+/g, '');
    }
  }
  
  // Extract name from rawText if not found
  let finalFirstNameFromText = finalFirstName;
  let finalLastNameFromText = finalLastName;
  if ((!cleanFirstName || cleanFirstName === 'Unknown') && data.rawText) {
    const lines = data.rawText.split('\n');
    for (const line of lines) {
      const trimmed = line.trim();
      // Look for lines that look like names (not emails, urls, etc.)
      if (trimmed && 
          !trimmed.includes('@') && 
          !trimmed.includes('http') && 
          !trimmed.toLowerCase().includes('linkedin') &&
          !trimmed.toLowerCase().includes('github') &&
          !trimmed.toLowerCase().includes('email') &&
          !trimmed.toLowerCase().includes('phone') &&
          !trimmed.toLowerCase().includes('mobile') &&
          trimmed.length > 2 && 
          trimmed.length < 50 &&
          !/\d/.test(trimmed)) {
        
        const nameParts = trimmed.split(/\s+/);
        if (nameParts.length >= 2) {
          finalFirstNameFromText = nameParts[0];
          finalLastNameFromText = nameParts.slice(1).join(' ');
          break;
        } else if (nameParts.length === 1 && finalFirstNameFromText === 'Unknown') {
          finalFirstNameFromText = nameParts[0];
        }
      }
    }
  }
  
  return {
    // Basic Info
    firstName: finalFirstNameFromText,
    lastName: finalLastNameFromText,
    email: finalEmail,
    phone: finalPhoneFromText,
    summary: cleanSummary,
    location: cleanLocation,
    currentJobTitle: cleanCurrentJobTitle,
    
    // Skills and Qualifications
    skills: [...new Set(skills)], // Remove duplicates
    languages: [...new Set(languages)],
    softwareSkills: [...new Set(softwareSkills)],
    
    // Experience and Education
    experience,
    education,
    
    // Additional fields from Affinda
    rawData: {
      affindaId: affindaData.meta?.identifier,
      fileName: affindaData.meta?.fileName,
      sourceEmail: affindaData.meta?.sourceEmail,
      createdDt: affindaData.meta?.createdDt,
      rawTextPreview: data.rawText?.substring(0, 200) + '...'
    }
  };
};

/**
 * @route   POST /api/v1/parse-resume
 * @desc    Parse resume using Affinda API
 * @access  Private
 */
if (!AFFINDA_CONFIGURED) {
  console.warn('Affinda API is not properly configured. Resume parsing will be disabled.');
  router.post('/', (req, res) => {
    res.status(503).json({
      success: false,
      error: 'Resume parsing is not configured. Please set AFFINDA_API_KEY and AFFINDA_WORKSPACE_ID environment variables.'
    });
  });
} else {
  // Handle resume file upload
  router.post('/', upload.single('resume'), async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ 
          success: false, 
          error: 'No file uploaded. Please upload a resume file.'
        });
      }

      // Log file upload info for debugging
      console.log('File uploaded successfully:', {
        originalname: req.file.originalname,
        size: req.file.size,
        mimetype: req.file.mimetype
      });

      console.log('Processing resume upload:', {
        filename: req.file.originalname,
        size: req.file.size,
        mimetype: req.file.mimetype,
        user: req.user?.id
      });

      const form = new FormData();
      form.append('file', fs.createReadStream(req.file.path));
      form.append('workspace', WORKSPACE_ID);

      // Upload document to Affinda
      const uploadResp = await axios({
        method: 'post',
        url: 'https://api.affinda.com/v3/documents',
        data: form,
        headers: {
          ...form.getHeaders(),
          'Authorization': AUTH_HEADER,
          'Accept': 'application/json'
        },
        maxContentLength: 10 * 1024 * 1024,
        maxBodyLength: 10 * 1024 * 1024,
        timeout: 60000
      });

      console.log('Document uploaded to Affinda. Response received');
      
      let documentId;
      let isDuplicate = false;
      let parsedData;
      
      // Check for duplicate document
      if (uploadResp.data.error?.errorCode === 'duplicate_document_error') {
        // Extract the document ID from the error message
        const match = uploadResp.data.error.errorDetail.match(/Document is a duplicate of (\w+)/);
        if (match && match[1]) {
          documentId = match[1];
          isDuplicate = true;
          console.log('Duplicate document detected. Using existing ID:', documentId);
          
          // Fetch existing document
          const existingDocResp = await axios.get(`https://api.affinda.com/v3/documents/${documentId}`, {
            headers: {
              'Authorization': AUTH_HEADER,
              'Accept': 'application/json'
            }
          });
          
          console.log('Fetched existing document data');
          parsedData = existingDocResp.data;
        } else {
          throw new Error('Failed to extract document ID from duplicate error message');
        }
      } else if (uploadResp.data.identifier) {
        documentId = uploadResp.data.identifier;
        console.log('New document created with ID:', documentId);
        
        // For new documents, poll for parsing completion
        let attempts = 0;
        const maxAttempts = 12; // 30 seconds total with 2.5s delay
        const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
        
        while (attempts < maxAttempts) {
          await delay(2500);
          console.log(`Polling for parsing completion (attempt ${attempts + 1}/${maxAttempts})...`);
          
          const statusResp = await axios.get(`https://api.affinda.com/v3/documents/${documentId}`, {
            headers: {
              'Authorization': AUTH_HEADER,
              'Accept': 'application/json'
            }
          });

          if (statusResp.data.status === 'success' || (statusResp.data.data && statusResp.data.meta)) {
            console.log('Document parsing completed successfully');
            parsedData = statusResp.data;
            break;
          }
          
          if (statusResp.data.status === 'error') {
            throw new Error(`Affinda parsing error: ${statusResp.data.error?.message || 'Unknown error'}`);
          }
          
          attempts++;
        }
        
        if (!parsedData) {
          throw new Error('Timeout waiting for Affinda parsing to complete');
        }
      } else if (uploadResp.data.data && uploadResp.data.meta) {
        // Direct response with parsed data
        console.log('Received parsed document data directly');
        parsedData = uploadResp.data;
      } else {
        console.error('Unexpected response format:', JSON.stringify(uploadResp.data, null, 2));
        throw new Error('Unexpected response format from Affinda API');
      }
      
      // Process the parsed data
      return await handleParsedResponse(req, res, parsedData, req.file, isDuplicate);
      
    } catch (error) {
      console.error('Error processing resume:', {
        error: error.message,
        stack: error.stack,
        response: error.response?.data
      });

      const status = error.response?.status || 500;
      const message = error.response?.data?.error?.message || 
                     error.response?.data?.message || 
                     error.message ||
                     'Failed to parse resume';
      
      res.status(status).json({ 
        success: false,
        error: message,
        details: process.env.NODE_ENV === 'development' ? {
          message: error.message,
          stack: error.stack
        } : undefined
      });
      
      // Clean up file on error
      cleanupFile(req.file);
    }
  });
}

/**
 * Handle the parsed response from Affinda
 */
async function handleParsedResponse(req, res, affindaData, uploadedFile, isDuplicate = false) {
  try {
    // Extract candidate data from Affinda response
    const extractedData = extractCandidateDataFromAffinda(affindaData);
    
    // Log what we extracted
    console.log('Successfully extracted data:', {
      name: `${extractedData.firstName} ${extractedData.lastName}`,
      email: extractedData.email,
      phone: extractedData.phone,
      skillsCount: extractedData.skills.length,
      softwareSkillsCount: extractedData.softwareSkills.length,
      languagesCount: extractedData.languages.length
    });
    
    // Prepare candidate data for database
    const candidateData = {
      // Basic Information
      firstName: extractedData.firstName,
      lastName: extractedData.lastName,
      email: extractedData.email,
      phone: extractedData.phone,
      location: extractedData.location,
      currentJobTitle: extractedData.currentJobTitle,
      createdBy: req.user.id,
      source: 'resume_upload',
      status: 'new'
    };

    // Check if we already have this candidate by email or phone
    let candidate = await Candidate.findOne({
      $or: [
        { email: { $ne: '', $eq: candidateData.email } },
        { phone: { $ne: '', $eq: candidateData.phone } }
      ].filter(condition => Object.values(condition)[0].$eq) // Only include conditions with non-empty values
    });

    if (candidate) {
      // Update existing candidate, preserving existing data where new data is missing
      const updateData = { ...candidateData };
      
      // Don't override existing arrays if the new ones are empty
      if (!updateData.skills?.length) delete updateData.skills;
      if (!updateData.softwareSkills?.length) delete updateData.softwareSkills;
      if (!updateData.languages?.length) delete updateData.languages;
      if (!updateData.experience?.length) delete updateData.experience;
      if (!updateData.education?.length) delete updateData.education;
      if (!updateData.projects?.length) delete updateData.projects;
      
      // Don't override existing file if no new file
      if (!updateData.resumeFile?.path) delete updateData.resumeFile;
      
      // Update the candidate
      candidate = await Candidate.findByIdAndUpdate(
        candidate._id,
        { $set: updateData },
        { new: true, runValidators: true }
      );
    } else {
      // Create new candidate
      candidate = await Candidate.create(candidateData);
    }

    // Clean up the uploaded file after processing
    await cleanupFile(uploadedFile);

    // Return success response
    return res.status(200).json({
      success: true,
      message: isDuplicate ? 'Duplicate resume detected. Updated existing candidate.' : 'Resume parsed successfully',
      data: {
        candidateId: candidate._id,
        name: candidate.firstName + ' ' + candidate.lastName,
        email: candidate.email,
        phone: candidate.phone,
        skillsCount: candidate.skills ? candidate.skills.length : 0,
        softwareSkillsCount: candidate.softwareSkills ? candidate.softwareSkills.length : 0,
        languagesCount: candidate.languages ? candidate.languages.length : 0,
        experienceCount: candidate.experience ? candidate.experience.length : 0,
        educationCount: candidate.education ? candidate.education.length : 0,
        projectsCount: candidate.projects ? candidate.projects.length : 0
      },
      isDuplicate,
      fileInfo: {
        fileName: uploadedFile.originalname,
        fileSize: uploadedFile.size,
        fileType: uploadedFile.mimetype,
        affindaId: extractedData.rawData.affindaId
      }
    });
    
    console.log('Sending success response');
    
  } catch (error) {
    console.error('Error processing parsed response:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to process parsed resume data',
      details: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  } finally {
    // Clean up the uploaded file
    cleanupFile(uploadedFile);
  }
}

/**
 * Clean up uploaded file
 */
function cleanupFile(file) {
  if (file?.path && fs.existsSync(file.path)) {
    fs.unlink(file.path, (unlinkErr) => {
      if (unlinkErr) {
        console.error('Error deleting temp file:', unlinkErr);
      }
    });
  }
}

export default router;