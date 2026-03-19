import express from 'express';
import { protect } from '../middleware/auth.js';
import Candidate from '../models/Candidate.js';
import advancedResults from '../middleware/advancedResults.js';

const router = express.Router();

// Import controllers
import {
  getCandidates,
  getCandidate,
  createCandidate,
  updateCandidate,
  deleteCandidate,
  uploadResume,
  parseResume
} from '../controllers/candidateController.js';

// Include other resource routers
import applicationRouter from './applicationRoutes.js';

// Re-route into other resource routers
router.use('/:candidateId/applications', applicationRouter);

// Public routes (if any)
// router.get('/', getCandidatesPublic);

// Protected routes
router.use(protect);

// Route for file upload and parsing
router.route('/upload').post(uploadResume);
router.route('/parse-resume').post(parseResume);

// Standard CRUD routes
router
  .route('/')
  .get(advancedResults(Candidate, ['applications']), getCandidates)
  .post(createCandidate);

router
  .route('/:id')
  .get(getCandidate)
  .put(updateCandidate)
  .delete(deleteCandidate);

export default router;
