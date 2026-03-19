const express = require('express');
const { check } = require('express-validator');
const {
  createJob,
  getJobs,
  getJob,
  updateJob,
  deleteJob,
  applyForJob,
  getJobStats
} = require('../controllers/jobController');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();

// Validation middleware
const jobValidation = [
  check('title', 'Title is required').not().isEmpty(),
  check('description', 'Description is required').not().isEmpty(),
  check('requirements', 'At least one requirement is required').isArray({ min: 1 }),
  check('responsibilities', 'At least one responsibility is required').isArray({ min: 1 }),
  check('location', 'Location is required').not().isEmpty(),
  check('type', 'Job type is required').isIn(['Full-time', 'Part-time', 'Contract', 'Internship', 'Temporary']),
  check('status', 'Invalid status').optional().isIn(['Draft', 'Published', 'Closed', 'Archived'])
];

// Apply auth middleware to all routes
router.use(protect);

// Public routes
router.get('/', getJobs);
router.get('/:id', getJob);

// Protected routes (require authentication and authorization)
router.post(
  '/',
  authorize('admin', 'recruiter'),
  jobValidation,
  createJob
);

router.put(
  '/:id',
  authorize('admin', 'recruiter'),
  jobValidation,
  updateJob
);

router.delete(
  '/:id',
  authorize('admin', 'recruiter'),
  deleteJob
);

// Candidate routes
router.post(
  '/:id/apply',
  authorize('candidate'),
  applyForJob
);

// Admin/Recruiter stats
router.get(
  '/stats',
  authorize('admin', 'recruiter'),
  getJobStats
);

module.exports = router;
