const mongoose = require('mongoose');

const jobSchema = new mongoose.Schema({
  title: {
    type: String,
    required: true,
    trim: true
  },
  description: {
    type: String,
    required: true
  },
  requirements: [{
    type: String,
    required: true
  }],
  responsibilities: [{
    type: String,
    required: true
  }],
  location: {
    type: String,
    required: true
  },
  type: {
    type: String,
    enum: ['Full-time', 'Part-time', 'Contract', 'Internship', 'Temporary'],
    required: true
  },
  salary: {
    min: Number,
    max: Number,
    currency: {
      type: String,
      default: 'USD'
    },
    isPublic: {
      type: Boolean,
      default: true
    }
  },
  status: {
    type: String,
    enum: ['Draft', 'Published', 'Closed', 'Archived'],
    default: 'Draft'
  },
  department: String,
  experienceLevel: {
    type: String,
    enum: ['Entry Level', 'Mid Level', 'Senior Level', 'Executive']
  },
  education: [String],
  skills: [String],
  benefits: [String],
  applicationDeadline: Date,
  startDate: Date,
  hiringManager: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  applicants: [{
    candidate: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Candidate'
    },
    status: {
      type: String,
      enum: ['Applied', 'Screening', 'Interview', 'Offered', 'Hired', 'Rejected'],
      default: 'Applied'
    },
    appliedDate: {
      type: Date,
      default: Date.now
    },
    notes: String
  }],
  isRemote: {
    type: Boolean,
    default: false
  },
  jobCode: {
    type: String,
    unique: true
  },
  views: {
    type: Number,
    default: 0
  },
  applicationsCount: {
    type: Number,
    default: 0
  },
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  updatedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Generate job code before saving
jobSchema.pre('save', async function(next) {
  if (!this.jobCode) {
    const Sequence = require('./Sequence');
    const seq = await Sequence.findByIdAndUpdate(
      'jobCode',
      { $inc: { seq: 1 } },
      { new: true, upsert: true, setDefaultsOnInsert: true }
    );
    this.jobCode = `JOB-${String(seq.seq).padStart(5, '0')}`;
  }
  next();
});

// Virtual for getting active applications count
jobSchema.virtual('activeApplications').get(function() {
  return this.applicants.filter(app => 
    ['Applied', 'Screening', 'Interview', 'Offered'].includes(app.status)
  ).length;
});

const Job = mongoose.model('Job', jobSchema);

module.exports = Job;
