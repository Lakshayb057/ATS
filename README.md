# ATS (Applicant Tracking System)

A modern, full-stack Applicant Tracking System built with React.js, Node.js, Express, and MongoDB. This system helps recruiters manage the entire hiring process from sourcing to onboarding.

## 🚀 Key Features

- 📝 **Candidate Management** - Track candidates through the hiring pipeline
- 🤖 **AI-Powered Parsing** - Automatically parse resumes and extract key information
- ✉️ **Multi-channel Communication** - Email and SMS communication sequences
- 📅 **Calendar Integration** - Schedule and manage interviews
- 🔍 **Advanced Search** - Powerful search and filtering capabilities
- 📊 **Analytics Dashboard** - Track hiring metrics and performance
- 🔒 **Role-Based Access Control** - Secure access control for different user roles
- 📱 **Responsive Design** - Works on desktop and mobile devices

## 🛠 Tech Stack

### Frontend
- React.js 18
- Redux for state management
- Tailwind CSS for styling
- React Router for navigation
- Axios for API calls
- Formik & Yup for form handling

### Backend
- Node.js & Express.js
- MongoDB with Mongoose ODM
- JWT Authentication
- Redis for caching
- Winston for logging
- Swagger for API documentation

### DevOps
- Docker & Docker Compose
- Nginx for reverse proxy
- PM2 for process management
- GitHub Actions for CI/CD

## 📋 Prerequisites

- Node.js v16 or later
- npm v8 or later or yarn
- MongoDB v5.0 or later (or MongoDB Atlas)
- Redis (for caching and rate limiting)
- Git

## 🚀 Quick Start Guide

### 1. Clone the Repository

```bash
git clone https://github.com/yourusername/ats-project.git
cd ats-project
```

### 2. Set Up Backend

1. Navigate to the server directory:
   ```bash
   cd server
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Configure environment variables:
   ```bash
   cp .env.example .env
   ```
   
   Edit the `.env` file with your configuration:
   ```env
   # Server Configuration
   NODE_ENV=development
   PORT=5000
   
   # MongoDB
   MONGODB_URI=mongodb://localhost:27017/ats_db
   
   # JWT
   JWT_SECRET=your_jwt_secret_key_here
   JWT_EXPIRE=30d
   JWT_COOKIE_EXPIRE=30
   
   # Email (SMTP)
   SMTP_HOST=smtp.gmail.com
   SMTP_PORT=587
   SMTP_EMAIL=your_email@gmail.com
   SMTP_PASSWORD=your_app_specific_password
   
   # Redis
   REDIS_URI=redis://localhost:6379
   
   # File Upload
   MAX_FILE_UPLOAD=10
   FILE_UPLOAD_PATH=./uploads
   
   # Rate Limiting
   RATE_LIMIT_WINDOW_MS=15*60*1000 # 15 minutes
   RATE_LIMIT_MAX=100
   ```

4. Seed the database with initial admin user:
   ```bash
   node seedAdmin.js
   ```

5. Start the development server:
   ```bash
   # Development
   npm run dev
   
   # Production
   npm start
   ```

### 3. Set Up Frontend

1. Open a new terminal and navigate to the client directory:
   ```bash
   cd ../client
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Configure environment variables:
   Create a `.env` file in the client directory:
   ```env
   REACT_APP_API_URL=http://localhost:5000/api
   REACT_APP_GOOGLE_ANALYTICS_ID=your_ga_id
   ```

4. Start the development server:
   ```bash
   npm start
   ```
   This will open the application in your default browser at `http://localhost:3000`

## 🐳 Docker Deployment

### Prerequisites
- Docker
- Docker Compose

### Running with Docker Compose

1. Create a `.env` file in the project root with your configuration
2. Run the following command:
   ```bash
   docker-compose up --build
   ```
3. Access the application at `http://localhost:3000`

## 🔧 Environment Variables

### Backend (.env)
- `NODE_ENV` - Application environment (development/production)
- `PORT` - Port to run the server on
- `MONGODB_URI` - MongoDB connection string
- `JWT_SECRET` - Secret for JWT token generation
- `SMTP_*` - SMTP configuration for sending emails
- `REDIS_URI` - Redis connection string
- `FILE_UPLOAD_PATH` - Path to store uploaded files

### Frontend (.env)
- `REACT_APP_API_URL` - Backend API URL
- `REACT_APP_GOOGLE_ANALYTICS_ID` - Google Analytics tracking ID

## 📂 Project Structure

```
ats-project/
├── client/                 # React frontend
│   ├── public/            # Static files
│   └── src/               # React source code
│       ├── assets/        # Images, fonts, etc.
│       ├── components/    # Reusable UI components
│       ├── config/        # Configuration files
│       ├── context/       # React context providers
│       ├── hooks/         # Custom React hooks
│       ├── layout/        # Layout components
│       ├── pages/         # Page components
│       ├── services/      # API services
│       ├── store/         # Redux store
│       ├── styles/        # Global styles
│       ├── utils/         # Utility functions
│       ├── App.js         # Main App component
│       └── index.js       # Entry point
│
└── server/                # Node.js backend
    ├── config/           # Configuration files
    ├── controllers/      # Route controllers
    ├── middleware/       # Custom middleware
    ├── models/           # MongoDB models
    ├── routes/           # API routes
    ├── services/         # Business logic
    ├── utils/            # Utility functions
    ├── .env              # Environment variables
    ├── server.js         # Express server
    └── seedAdmin.js      # Database seeder
```

## 📚 API Documentation

API documentation is available at `http://localhost:5000/api-docs` when the server is running.

## 🔒 Security

- Rate limiting to prevent brute force attacks
- Helmet for setting secure HTTP headers
- XSS protection
- Data sanitization
- Secure HTTP headers
- CORS enabled for frontend origin only
- JWT token-based authentication
- Password hashing with bcrypt
- Request validation
- SQL injection prevention

## 🧪 Testing

### Backend Tests
```bash
cd server
npm test
```

### Frontend Tests
```bash
cd client
npm test
```

## 🚀 Deployment

### Prerequisites
- Node.js
- PM2 (for process management)
- Nginx (as reverse proxy)
- SSL certificate (Let's Encrypt)

### Deployment Steps

1. Build the frontend for production:
   ```bash
   cd client
   npm run build
   ```

2. Set up PM2 to manage the Node.js process:
   ```bash
   # Install PM2 globally
   npm install -g pm2
   
   # Start the server with PM2
   cd ../server
   pm2 start server.js --name ats-api
   
   # Set up PM2 to start on system boot
   pm2 startup
   pm2 save
   ```

3. Configure Nginx as a reverse proxy:
   ```nginx
   server {
       listen 80;
       server_name yourdomain.com;
       
       location / {
           root /path/to/client/build;
           try_files $uri /index.html;
       }
       
       location /api {
           proxy_pass http://localhost:5000;
           proxy_http_version 1.1;
           proxy_set_header Upgrade $http_upgrade;
           proxy_set_header Connection 'upgrade';
           proxy_set_header Host $host;
           proxy_cache_bypass $http_upgrade;
       }
   }
   ```

4. Set up SSL with Let's Encrypt:
   ```bash
   sudo apt install certbot python3-certbot-nginx
   sudo certbot --nginx -d yourdomain.com
   ```

## 🤝 Contributing

1. Fork the repository
2. Create your feature branch (`git checkout -b feature/AmazingFeature`)
3. Commit your changes (`git commit -m 'Add some AmazingFeature'`)
4. Push to the branch (`git push origin feature/AmazingFeature`)
5. Open a Pull Request

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🙏 Acknowledgments

- [React](https://reactjs.org/)
- [Node.js](https://nodejs.org/)
- [Express](https://expressjs.com/)
- [MongoDB](https://www.mongodb.com/)
- [Tailwind CSS](https://tailwindcss.com/)

---

Made with ❤️ by [Your Name]his project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.
