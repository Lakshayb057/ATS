import mongoose from 'mongoose';
const { Schema } = mongoose;

const sequenceStepSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true
  },
  trigger: {
    type: String,
    required: true
  },
  isAutomated: {
    type: Boolean,
    default: false
  },
  channel: {
    type: String,
    enum: ['sms', 'email', 'whatsapp', 'phone'],
    required: true
  },
  template: {
    type: String,
    required: true
  },
  delay: {
    type: Number, // in hours
    default: 0
  },
  order: {
    type: Number,
    required: true
  }
});

const sequenceSchema = new mongoose.Schema({
  name: {
    type: String,
    required: true,
    unique: true
  },
  description: {
    type: String
  },
  steps: [sequenceStepSchema],
  isActive: {
    type: Boolean,
    default: true
  },
  targetSource: [String],
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  }
}, {
  timestamps: true
});

const Sequence = mongoose.model('Sequence', sequenceSchema);
export default Sequence;
