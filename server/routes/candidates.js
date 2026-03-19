import express from 'express';
import multer from 'multer';
import { body, validationResult } from 'express-validator';
import Candidate from '../models/Candidate.js';

const router = express.Router();

// Configure multer for file uploads
const storage = multer.memoryStorage();
const upload = multer({ storage: storage });

// Get all candidates with filters
router.get('/', async (req, res) => {
  try {
    const { status, source, sequence, daysInATS, search, page = 1, limit = 10 } = req.query;
    let filter = {};

    // Apply filters
    if (status) filter.status = status;
    if (source) filter.source = source;
    if (sequence) filter.sequence = sequence;
    
    if (daysInATS) {
      const date = new Date();
      date.setDate(date.getDate() - parseInt(daysInATS));
      filter.createdAt = { $gte: date };
    }

    if (search) {
      filter.$or = [
        { firstName: { $regex: search, $options: 'i' } },
        { lastName: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } }
      ];
    }

    const candidates = await Candidate.find(filter)
      .sort({ createdAt: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);

    const total = await Candidate.countDocuments(filter);

    res.json({
      success: true,
      count: candidates.length,
      total,
      totalPages: Math.ceil(total / limit),
      currentPage: Number(page),
      data: candidates
    });
  } catch (error) {
    res.status(500).json({ success: false, error: 'Server Error' });
  }
});

// Create new candidate
router.post('/', [
  body('firstName', 'First name is required').notEmpty(),
  body('lastName', 'Last name is required').notEmpty(),
  body('email', 'Please include a valid email').isEmail(),
  body('phone', 'Phone number is required').notEmpty(),
  body('source', 'Source is required').notEmpty()
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  try {
    const candidate = new Candidate(req.body);
    await candidate.save();
    res.status(201).json({ success: true, data: candidate });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).json({ success: false, error: 'Email already exists' });
    }
    res.status(500).json({ success: false, error: 'Server Error' });
  }
});

// Get single candidate
router.get('/:id', async (req, res) => {
  try {
    const candidate = await Candidate.findById(req.params.id);
    if (!candidate) {
      return res.status(404).json({ success: false, error: 'Candidate not found' });
    }
    res.json({ success: true, data: candidate });
  } catch (error) {
    res.status(500).json({ success: false, error: 'Server Error' });
  }
});

// Update candidate
router.put('/:id', async (req, res) => {
  try {
    const candidate = await Candidate.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true, runValidators: true }
    );
    
    if (!candidate) {
      return res.status(404).json({ success: false, error: 'Candidate not found' });
    }
    
    res.json({ success: true, data: candidate });
  } catch (error) {
    res.status(500).json({ success: false, error: 'Server Error' });
  }
});

// Delete candidate
router.delete('/:id', async (req, res) => {
  try {
    const candidate = await Candidate.findByIdAndDelete(req.params.id);
    
    if (!candidate) {
      return res.status(404).json({ success: false, error: 'Candidate not found' });
    }
    
    res.json({ success: true, data: {} });
  } catch (error) {
    res.status(500).json({ success: false, error: 'Server Error' });
  }
});

// Upload candidate document
router.post('/:id/documents', upload.single('document'), async (req, res) => {
  try {
    const candidate = await Candidate.findById(req.params.id);
    if (!candidate) {
      return res.status(404).json({ success: false, error: 'Candidate not found' });
    }

    // In a real application, you would upload to cloud storage
    // For now, we'll simulate the document object
    const document = {
      name: req.file.originalname,
      url: `https://storage.example.com/documents/${req.file.filename}`,
      type: req.body.type || 'general'
    };

    candidate.documents.push(document);
    await candidate.save();

    res.json({ success: true, data: candidate });
  } catch (error) {
    res.status(500).json({ success: false, error: 'Server Error' });
  }
});

// Update candidate status
router.patch('/:id/status', async (req, res) => {
  try {
    const { status, currentStage } = req.body;
    const candidate = await Candidate.findByIdAndUpdate(
      req.params.id,
      { status, currentStage },
      { new: true, runValidators: true }
    ).populate('sequence');

    if (!candidate) {
      return res.status(404).json({ success: false, error: 'Candidate not found' });
    }

    res.json({ success: true, data: candidate });
  } catch (error) {
    res.status(500).json({ success: false, error: 'Server Error' });
  }
});

export default router;
