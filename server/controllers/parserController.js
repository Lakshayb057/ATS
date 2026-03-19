import FormData from "form-data";
import axios from "axios";
import ErrorResponse from "../utils/errorResponse.js";
import asyncHandler from "../middleware/async.js";
import { collectRawValues } from "../utils/objectUtils.js";

// Configuration
const AFFINDA_API_URL = "https://api.affinda.com/v3/documents";
const RAW_API_KEY = process.env.AFFINDA_API_KEY || '';
const WORKSPACE_ID = process.env.AFFINDA_WORKSPACE_ID || '';

// Clean API key (remove 'Bearer ' prefix if present)
const cleanApiKey = RAW_API_KEY.replace(/^Bearer\s*/i, '');
const AFFINDA_API_KEY = cleanApiKey;
const AFFINDA_WORKSPACE = WORKSPACE_ID;

// Log configuration status
console.log('Parser Controller Configuration:', {
  hasApiKey: !!AFFINDA_API_KEY,
  hasWorkspace: !!AFFINDA_WORKSPACE,
  nodeEnv: process.env.NODE_ENV
});

/**
 * @desc    Parse resume file using Affinda API (Direct Integration)
 * @route   POST /parse-resume
 * @access  Private
 */
export const parseResume = asyncHandler(async (req, res, next) => {
  try {
    console.log("Starting resume parsing...");
    
    if (!req.file) {
      console.error("No file uploaded");
      return next(new ErrorResponse("Please upload a file", 400));
    }

    if (!AFFINDA_API_KEY || !AFFINDA_WORKSPACE) {
      console.error("Affinda API is not properly configured");
      return next(new ErrorResponse("Resume parsing service is not configured", 503));
    }

    console.log("File received:", {
      originalname: req.file.originalname,
      mimetype: req.file.mimetype,
      size: req.file.size
    });

    // Prepare form data
    const formData = new FormData();
    formData.append("file", req.file.buffer, {
      filename: req.file.originalname,
      contentType: req.file.mimetype
    });
    
    // Add workspace if available
    if (AFFINDA_WORKSPACE) {
      formData.append("workspace", AFFINDA_WORKSPACE);
    }

    console.log("Sending request to Affinda API...");
    
    // Make request to Affinda API
    const response = await axios.post(
      AFFINDA_API_URL, 
      formData,
      {
        headers: {
          ...formData.getHeaders(),
          "Authorization": `Bearer ${AFFINDA_API_KEY}`,
          "Accept": "application/json"
        },
        maxBodyLength: Infinity,
      }
    );

    console.log("Received response from Affinda API:", {
      status: response.status,
      statusText: response.statusText,
      data: Object.keys(response.data || {})
    });

    // Extract raw values from the response
    const rawValues = collectRawValues(response.data);
    console.log('Extracted raw values from response:', rawValues);

    // Log the complete raw response (truncated if too large)
    const responseString = JSON.stringify(response.data, null, 2);
    console.log("Affinda API response (truncated):", 
      responseString.length > 1000 
        ? responseString.substring(0, 1000) + '...' 
        : responseString
    );

    // Return the response data with raw values
    const result = {
      success: true,
      data: response.data
    };

    // Only include raw values if any were found
    if (rawValues.length > 0) {
      result.rawValues = rawValues;
    }

    res.status(200).json(result);

  } catch (error) {
    console.error('Error parsing resume:', {
      message: error.message,
      response: error.response?.data,
      stack: error.stack
    });
    
    let errorMessage = 'Failed to parse resume';
    let statusCode = 500;
    
    if (error.response) {
      // The request was made and the server responded with a status code
      // that falls out of the range of 2xx
      errorMessage = error.response.data?.message || error.response.statusText || errorMessage;
      statusCode = error.response.status;
    } else if (error.request) {
      // The request was made but no response was received
      errorMessage = 'No response received from Affinda API';
    }
    
    return next(new ErrorResponse(errorMessage, statusCode));
  }
});
