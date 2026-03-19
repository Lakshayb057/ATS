import request from 'supertest';
import express from 'express';
import multer from 'multer';
import { fileURLToPath } from 'url';
import path from 'path';
import { collectRawValues } from '../utils/objectUtils.js';

// Mock the Affinda API response
const mockAffindaResponse = {
  status: 'success',
  data: {
    document: {
      id: 'test-doc-123',
      raw: {
        name: 'John Doe',
        email: 'john@example.com',
        phone: '123-456-7890',
        education: [
          { degree: 'BSc', field: 'Computer Science', raw: { gpa: '3.8' } },
          { degree: 'MSc', field: 'Data Science' }
        ],
        experience: [
          { title: 'Developer', company: 'Tech Inc', raw: { duration: '2 years' } },
          { title: 'Intern', company: 'Startup' }
        ]
      }
    }
  }
};

// Mock axios
jest.mock('axios');
import axios from 'axios';

// Create test app
const app = express();
const upload = multer({ storage: multer.memoryStorage() });

// Mock route for testing
app.post('/test-parse-resume', upload.single('resume'), async (req, res) => {
  try {
    // Simulate Affinda API call
    const response = await axios.post('https://api.affinda.com/v3/documents');
    const rawValues = collectRawValues(response.data);
    
    res.status(200).json({
      success: true,
      data: response.data,
      rawValues
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

describe('Resume Parser', () => {
  beforeEach(() => {
    // Reset all mocks before each test
    jest.clearAllMocks();
    
    // Mock successful API response
    axios.post.mockResolvedValue({ data: mockAffindaResponse });
  });

  it('should extract raw values from resume data', async () => {
    // Create a mock file
    const filePath = path.join(process.cwd(), 'test', 'samples', 'sample-resume.pdf');
    
    // Make request to our test endpoint
    const response = await request(app)
      .post('/test-parse-resume')
      .attach('resume', filePath);

    // Check response status
    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    
    // Check if raw values were extracted correctly
    expect(Array.isArray(response.body.rawValues)).toBe(true);
    expect(response.body.rawValues).toContainEqual({ gpa: '3.8' });
    expect(response.body.rawValues).toContainEqual({ duration: '2 years' });
    
    // Verify the raw values count
    expect(response.body.rawValues.length).toBe(2);
  });

  it('should handle missing raw values', async () => {
    // Mock response with no raw values
    const noRawResponse = {
      status: 'success',
      data: {
        document: {
          id: 'test-doc-456',
          name: 'Jane Smith',
          education: [{ degree: 'BBA' }]
        }
      }
    };
    
    axios.post.mockResolvedValueOnce({ data: noRawResponse });
    
    const filePath = path.join(process.cwd(), 'test', 'samples', 'sample-resume.pdf');
    const response = await request(app)
      .post('/test-parse-resume')
      .attach('resume', filePath);
    
    expect(response.status).toBe(200);
    expect(Array.isArray(response.body.rawValues)).toBe(true);
    expect(response.body.rawValues.length).toBe(0);
  });
});
