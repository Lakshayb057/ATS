import express from 'express';
import Sequence from '../models/Sequence.js';

const router = express.Router();

// Get all sequences
router.get('/', async (req, res) => {
  try {
    const sequences = await Sequence.find().populate('createdBy', 'name email');
    res.json(sequences);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Create new sequence
router.post('/', async (req, res) => {
  try {
    const sequence = new Sequence(req.body);
    await sequence.save();
    res.status(201).json(sequence);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

// Update sequence
router.put('/:id', async (req, res) => {
  try {
    const sequence = await Sequence.findByIdAndUpdate(
      req.params.id,
      req.body,
      { new: true }
    );
    res.json(sequence);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
});

export default router;
