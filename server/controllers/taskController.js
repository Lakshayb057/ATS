import Task from '../models/Task.js';
import ErrorResponse from '../utils/errorResponse.js';

// Get all tasks for the logged-in user
export const getMyTasks = async (req, res, next) => {
  try {
    const tasks = await Task.find({ assignedTo: req.user.id })
      .populate('assignedTo', 'name email')
      .populate('createdBy', 'name email');
    res.status(200).json({ success: true, data: tasks });
  } catch (err) {
    next(err);
  }
};

// Create a new task (admin only)
export const createTask = async (req, res, next) => {
  try {
    const task = await Task.create({
      ...req.body,
      createdBy: req.user.id
    });
    res.status(201).json({ success: true, data: task });
  } catch (err) {
    next(err);
  }
};

// Update a task
export const updateTask = async (req, res, next) => {
  try {
    let task = await Task.findById(req.params.id);

    if (!task) {
      return next(new ErrorResponse(`Task not found with id of ${req.params.id}`, 404));
    }

    // Make sure user is task creator or admin
    if (task.createdBy.toString() !== req.user.id && req.user.role !== 'admin') {
      return next(new ErrorResponse(`Not authorized to update this task`, 401));
    }

    task = await Task.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true
    });

    res.status(200).json({ success: true, data: task });
  } catch (err) {
    next(err);
  }
};

// Delete a task
export const deleteTask = async (req, res, next) => {
  try {
    const task = await Task.findById(req.params.id);

    if (!task) {
      return next(new ErrorResponse(`Task not found with id of ${req.params.id}`, 404));
    }

    // Make sure user is task creator or admin
    if (task.createdBy.toString() !== req.user.id && req.user.role !== 'admin') {
      return next(new ErrorResponse(`Not authorized to delete this task`, 401));
    }

    await task.remove();

    res.status(200).json({ success: true, data: {} });
  } catch (err) {
    next(err);
  }
};

// Add comment to task
export const addComment = async (req, res, next) => {
  try {
    const { text } = req.body;
    
    const task = await Task.findById(req.params.id);
    
    if (!task) {
      return next(new ErrorResponse(`Task not found with id of ${req.params.id}`, 404));
    }

    const comment = {
      user: req.user.id,
      text
    };

    task.comments.unshift(comment);
    await task.save();

    res.status(200).json({ success: true, data: task });
  } catch (err) {
    next(err);
  }
};
