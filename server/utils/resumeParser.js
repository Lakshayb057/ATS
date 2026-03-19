import axios from 'axios';
import FormData from 'form-data';
import fs from 'fs';

// Configuration
const AFFINDA_API_KEY = process.env.AFFINDA_API_KEY || '';
const AFFINDA_WORKSPACE_ID = process.env.AFFINDA_WORKSPACE_ID || '';

// Clean API key (remove 'Bearer ' prefix if present)
const cleanApiKey = AFFINDA_API_KEY.replace(/^Bearer\s*/i, '');
const AUTH_HEADER = `Bearer ${cleanApiKey}`;

/**
 * Extract candidate data from Affinda API response
 * @param {Object} affindaData - Raw data from Affinda API
 * @returns {Object} Extracted and formatted candidate data
 */
export const extractCandidateDataFromAffinda = (affindaData) => {
  const data = affindaData.data || {};
  
  // Log the data structure for debugging
  console.log('Affinda data keys:', Object.keys(data));
  console.log('Raw text preview:', data.rawText?.substring(0, 500) + '...');
  
  // Initialize variables for extracted data
  let firstName = '';
  let lastName = '';
  let email = '';
  let phone = '';
  let location = '';
  let summary = '';
  let currentJobTitle = '';
  
  // Extract name from candidateName
  const candidateName = data.candidateName?.raw || data.candidateName || '';
  console.log('Candidate name from Affinda:', candidateName);
  
  if (candidateName) {
    const nameParts = candidateName.trim().split(/\s+/);
    if (nameParts.length >= 2) {
      firstName = nameParts[0];
      lastName = nameParts.slice(1).join(' ');
    } else if (nameParts.length === 1) {
      firstName = nameParts[0];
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
  
  // Extract experience
  const experience = [];
  if (data.workExperience && Array.isArray(data.workExperience)) {
    data.workExperience.forEach(exp => {
      experience.push({
        company: exp.organization || exp.company || '',
        title: exp.jobTitle || exp.title || '',
        startDate: exp.dates?.startDate || exp.startDate || '',
        endDate: exp.dates?.endDate || exp.endDate || '',
        isCurrent: exp.isCurrent || false,
        location: exp.location || exp.locationName || '',
        description: exp.description || exp.summary || '',
        responsibilities: exp.responsibilities || []
      });
    });
  }
  
  // Extract education
  const education = [];
  if (data.education && Array.isArray(data.education)) {
    data.education.forEach(edu => {
      education.push({
        institution: edu.organization || edu.institution || '',
        degree: edu.degree || edu.qualification || '',
        field: edu.field || edu.area || edu.major || '',
        startDate: edu.dates?.startDate || edu.startDate || '',
        endDate: edu.dates?.endDate || edu.endDate || '',
        isCurrent: edu.isCurrent || false,
        location: edu.location || edu.locationName || '',
        description: edu.description || edu.activities || '',
        grade: edu.grade || edu.score || ''
      });
    });
  }
  
  // Extract projects
  const projects = [];
  if (data.projects && Array.isArray(data.projects)) {
    data.projects.forEach(proj => {
      projects.push({
        title: proj.name || proj.title || '',
        description: proj.description || '',
        startDate: proj.dates?.startDate || proj.startDate || '',
        endDate: proj.dates?.endDate || proj.endDate || '',
        isCurrent: proj.isCurrent || false,
        technologies: proj.technologies || [],
        url: proj.url || '',
        isOpenSource: proj.isOpenSource || false
      });
    });
  }
  
  // Extract certifications
  const certifications = [];
  if (data.certifications && Array.isArray(data.certifications)) {
    data.certifications.forEach(cert => {
      certifications.push({
        name: cert.name || '',
        issuer: cert.issuer || cert.organization || '',
        issueDate: cert.date || cert.issueDate || '',
        expirationDate: cert.expirationDate || '',
        credentialId: cert.credentialId || '',
        credentialUrl: cert.url || cert.credentialUrl || ''
      });
    });
  }
  
  // Return the extracted and formatted data
  return {
    // Basic Information
    firstName,
    lastName,
    email,
    phone,
    location,
    summary,
    currentJobTitle,
    
    // Skills and Qualifications
    skills: [...new Set(skills)], // Remove duplicates
    softwareSkills: [...new Set(softwareSkills)],
    languages: [...new Set(languages)],
    
    // Experience and Education
    experience,
    education,
    projects,
    certifications,
    
    // Raw data for reference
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
 * Parse resume file using Affinda API
 * @param {Object} file - The uploaded file object
 * @returns {Promise<Object>} Parsed resume data
 */
export const parseResumeWithAffinda = async (file) => {
  if (!AFFINDA_API_KEY || !AFFINDA_WORKSPACE_ID) {
    throw new Error('Affinda API is not properly configured. Please set AFFINDA_API_KEY and AFFINDA_WORKSPACE_ID environment variables.');
  }

  const form = new FormData();
  form.append('file', fs.createReadStream(file.path));
  form.append('workspace', AFFINDA_WORKSPACE_ID);
  
  try {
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
      maxContentLength: 10 * 1024 * 1024, // 10MB
      maxBodyLength: 10 * 1024 * 1024,
      timeout: 60000
    });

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
        
        // Fetch existing document
        const existingDocResp = await axios.get(`https://api.affinda.com/v3/documents/${documentId}`, {
          headers: {
            'Authorization': AUTH_HEADER,
            'Accept': 'application/json'
          }
        });
        
        parsedData = existingDocResp.data;
      } else {
        throw new Error('Failed to extract document ID from duplicate error message');
      }
    } else if (uploadResp.data.identifier) {
      documentId = uploadResp.data.identifier;
      
      // For new documents, poll for parsing completion
      let attempts = 0;
      const maxAttempts = 12; // 30 seconds total with 2.5s delay
      const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
      
      while (attempts < maxAttempts) {
        await delay(2500);
        
        const statusResp = await axios.get(`https://api.affinda.com/v3/documents/${documentId}`, {
          headers: {
            'Authorization': AUTH_HEADER,
            'Accept': 'application/json'
          }
        });

        if (statusResp.data.status === 'success' || (statusResp.data.data && statusResp.data.meta)) {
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
      parsedData = uploadResp.data;
    } else {
      throw new Error('Unexpected response format from Affinda API');
    }
    
    // Extract and return the parsed data
    return {
      isDuplicate,
      data: extractCandidateDataFromAffinda(parsedData),
      meta: parsedData.meta
    };
    
  } catch (error) {
    console.error('Error parsing resume with Affinda:', error);
    throw new Error(`Failed to parse resume: ${error.message}`);
  }
};
