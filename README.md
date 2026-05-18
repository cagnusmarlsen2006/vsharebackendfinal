# VShare Backend – Secure File Sharing System

Backend architecture for VShare, a secure and scalable MERN-based file sharing platform designed for efficient file management, authentication, cloud integration, and intelligent text analysis.

This backend handles authentication, file uploads, secure sharing, scheduled cleanup tasks, cloud storage integration, and NLP-based text mining features.

---

## Features

- REST API architecture
- Secure JWT Authentication
- Google OAuth 2.0 Integration
- File Upload & Management System
- Cloud Storage Integration
- Protected Routes & Middleware
- Scheduled Cron Jobs
- NLP-based Named Entity Recognition (NER)
- MongoDB Database Integration
- Scalable Express Server Architecture
- Secure User Session Handling
- File Sharing & Access Control

---

## Tech Stack

### Backend
- Node.js
- Express.js

### Database
- MongoDB
- Mongoose

### Authentication & Security
- JWT Tokens
- Google OAuth 2.0
- bcrypt.js

### Cloud & Storage
- Cloudinary / Cloud Storage Integration

### Machine Learning / NLP
- Named Entity Recognition (NER)
- Text Mining Concepts

### Scheduling
- Node Cron

---

## Backend Architecture

```bash
backend/
│── controllers/
│── routes/
│── middleware/
│── models/
│── config/
│── services/
│── utils/
│── cron/
│── uploads/
│── server.js
│── package.json
└── .env
