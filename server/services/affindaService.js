// In affindaService.js
import axios from 'axios';
import FormData from 'form-data';
import fs from 'fs';
import path from 'path';
import { collectRawValues } from '../utils/objectUtils.js';

// Configuration
const RAW_API_KEY = process.env.AFFINDA_API_KEY || '';
const WORKSPACE_ID = process.env.AFFINDA_WORKSPACE_ID || '';
const cleanApiKey = RAW_API_KEY.replace(/^Bearer\s*/i, '');
const AUTH_HEADER = `Bearer ${cleanApiKey}`;

console.log('Affinda Service Configuration:', {
  hasApiKey: !!cleanApiKey,
  hasWorkspaceId: !!WORKSPACE_ID,
  nodeEnv: process.env.NODE_ENV
});

export const parseResume = async (filePath) => {
    if (!cleanApiKey || !WORKSPACE_ID) {
        throw new Error('Affinda API is not properly configured. Missing AFFINDA_API_KEY or AFFINDA_WORKSPACE_ID');
    }

    try {
        console.log('Starting resume parsing for file:', filePath);
        
        const form = new FormData();
        form.append('file', fs.createReadStream(filePath), {
            filename: path.basename(filePath),
            contentType: 'application/octet-stream' // Let Affinda detect the content type
        });
        form.append('workspace', WORKSPACE_ID);

        console.log('Uploading document to Affinda...');
        
        // Upload the file to Affinda
        const uploadResponse = await axios.post(
            'https://api.affinda.com/v3/documents',
            form,
            {
                headers: {
                    'Authorization': AUTH_HEADER,
                    ...form.getHeaders(),
                    'Accept': 'application/json'
                },
                maxBodyLength: 10 * 1024 * 1024, // 10MB
                timeout: 60000 // 1 minute timeout
            }
        );

        const documentId = uploadResponse.data.identifier;
        console.log('Document uploaded to Affinda. Document ID:', documentId);

        // Wait for parsing to complete (polling with a delay)
        let parsedData;
        let attempts = 0;
        const maxAttempts = 12; // 30 seconds total with 2.5s delay
        const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

        console.log('Polling for parsing results...');
        
        while (attempts < maxAttempts) {
            await delay(2500); // 2.5 seconds between attempts
            console.log(`Polling Affinda API (attempt ${attempts + 1}/${maxAttempts})...`);
            
            const statusResponse = await axios.get(
                `https://api.affinda.com/v3/documents/${documentId}`,
                {
                    headers: { 
                        'Authorization': AUTH_HEADER,
                        'Accept': 'application/json'
                    },
                    timeout: 10000 // 10 second timeout
                }
            );

            if (statusResponse.data.status === 'success') {
                console.log('Document parsing completed successfully');
                parsedData = statusResponse.data;
                break;
            } else if (statusResponse.data.status === 'error') {
                const errorMsg = statusResponse.data.error?.message || 'Unknown error';
                console.error('Affinda parsing error:', errorMsg);
                throw new Error(`Affinda parsing error: ${errorMsg}`);
            }
            
            attempts++;
        }

        if (!parsedData) {
            throw new Error('Timeout waiting for resume parsing to complete');
        }

        // Extract all raw values from the parsed data
        const rawValues = collectRawValues(parsedData);
        console.log('Collected raw values from resume:', rawValues);

        // Format the data to match our Candidate model
        const formattedData = formatParsedData(parsedData);
        
        // Add the raw values to the formatted data for reference
        if (rawValues.length > 0) {
            formattedData.rawValues = rawValues;
        }
        
        return formattedData;
        
    } catch (error) {
        console.error('Error in parseResume:', {
            message: error.message,
            stack: error.stack,
            response: error.response?.data
        });
        throw error; // Re-throw to be handled by the caller
    }
};

// ... rest of the file remains the same ...