import mongoose from 'mongoose';

const experienceSchema = new mongoose.Schema({
  company: { type: String, required: true },
  title: { type: String, required: true },
  startDate: String,
  endDate: String,
  description: String,
  isCurrent: Boolean,
  location: String,
  responsibilities: [String]
});

const educationSchema = new mongoose.Schema({
  institution: { type: String, required: true },
  degree: String,
  field: String,
  startDate: String,
  endDate: String,
  isCurrent: Boolean,
  location: String,
  grade: String,
  description: String
});

const skillSchema = new mongoose.Schema({
  name: { type: String, required: true },
  yearsExperience: Number,
  confidence: Number,
  type: String
});

const languageSchema = new mongoose.Schema({
  name: { type: String, required: true },
  proficiency: String
});

const socialLinksSchema = new mongoose.Schema({
  linkedin: String,
  github: String,
  portfolio: String,
  twitter: String,
  stackoverflow: String
});

const locationSchema = new mongoose.Schema({
  formatted: String,
  city: String,
  state: String,
  country: String,
  postalCode: String
});

const candidateSchema = new mongoose.Schema({
  // Basic Information
  firstName: {
    type: String,
    required: true,
    trim: true
  },
  lastName: {
    type: String,
    required: true,
    trim: true,
    default: ''
  },
  email: {
    type: String,
    unique: true,
    sparse: true,
    lowercase: true,
    trim: true,
    match: [/^\S+@\S+\.\S+$/, 'Please enter a valid email address']
  },
  phone: {
    type: String,
    trim: true
  },
  location: locationSchema,
  summary: {
    type: String,
    trim: true
  },
  objective: {
    type: String,
    trim: true
  },
  currentJobTitle: {
    type: String,
    trim: true
  },
  currentCompany: {
    type: String,
    trim: true
  },
  headline: String,
  totalExperience: Number,
  
  // Skills & Qualifications
  skills: [skillSchema],
  softwareSkills: [skillSchema],
  languages: [languageSchema],
  certifications: [{
    name: String,
    issuer: String,
    issueDate: Date,
    expirationDate: Date,
    credentialId: String,
    credentialUrl: String
  }],
  
  // Experience & Education
  experience: [experienceSchema],
  education: [educationSchema],
  
  // Projects
  projects: [{
    title: String,
    description: String,
    startDate: Date,
    endDate: Date,
    isCurrent: Boolean,
    technologies: [String],
    url: String,
    isOpenSource: Boolean
  }],
  
  // Resume File Info
  resumeFile: {
    fileName: String,
    fileSize: Number,
    fileType: String,
    affindaId: String,
    uploadedAt: { type: Date, default: Date.now }
  },
  
  // Social & Online Presence
  socialLinks: socialLinksSchema,
  profiles: [{
    network: String,
    url: String,
    username: String
  }],
  
  // Metadata
  source: {
    type: String,
    enum: ['job_board', 'advertising', 'referral', 'direct', 'resume_upload', 'career_site', 'agency', 'other'],
    default: 'resume_upload'
  },
  
  status: {
    type: String,
    enum: ['new', 'contacted', 'interview_scheduled', 'interviewed', 'offer_sent', 'hired', 'rejected', 'withdrawn'],
    default: 'new'
  },
  
  // Professional Information
  profession: String,
  industry: String,
  salary: {
    current: {
      amount: Number,
      currency: String
    },
    expected: {
      amount: Number,
      currency: String
    }
  },
  noticePeriod: String,
  
  // Audit & Tracking
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  
  updatedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  },
  
  // Integration Data
  affindaId: String,
  affindaData: mongoose.Schema.Types.Mixed, // Store raw Affinda data
  
  // Soft Delete
  isActive: {
    type: Boolean,
    default: true
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Indexes for better query performance
candidateSchema.index({ email: 1 });
candidateSchema.index({ 'location.formatted': 1 });
candidateSchema.index({ 'location.country': 1 });
candidateSchema.index({ status: 1 });
candidateSchema.index({ 'skills.name': 1 });
candidateSchema.index({ createdAt: -1 });

// Virtual for full name
candidateSchema.virtual('fullName').get(function() {
  return `${this.firstName} ${this.lastName}`.trim();
});

// Virtual for location string
candidateSchema.virtual('locationString').get(function() {
  if (!this.location || !this.location.formatted) {
    if (this.location && (this.location.city || this.location.country)) {
      return [this.location.city, this.location.country].filter(Boolean).join(', ');
    }
    return '';
  }
  return this.location.formatted;
});

const Candidate = mongoose.model('Candidate', candidateSchema);

export default Candidate;