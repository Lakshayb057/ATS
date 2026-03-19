import express from 'express';
import {
  getMyTasks,
  createTask,
  updateTask,
  deleteTask,
  addComment
} from '../controllers/taskController.js';
import { protect, restrictTo } from '../middleware/auth.js';

const router = express.Router();

// All routes are protected
router.use(protect);

// /tasks/me
router.get('/me', getMyTasks);

// /tasks
router
  .route('/')
  .post(restrictTo('admin'), createTask);

// /tasks/:id
router
  .route('/:id')
  .put(updateTask)
  .delete(deleteTask);

// /tasks/:id/comments
router.post('/:id/comments', addComment);

export default router;
