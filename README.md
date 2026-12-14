# User Management REST API

A lightweight RESTful API for managing users, built with **Node.js**, **Express 5**, and **MongoDB (Mongoose)** using a clean MVC folder structure (`models`, `controllers`, `routes`, `middlewares`).

## Features

- Full CRUD endpoints for users (`/api/users`)
- Supports both JSON (`application/json`) and URL-encoded (`application/x-www-form-urlencoded`) request bodies
- Accepts both `camelCase` (`firstName`, `lastName`, `jobTitle`) and `snake_case` (`first_name`, `last_name`, `job_title`) field names
- Input validation, MongoDB ObjectId validation, duplicate email handling (`409 Conflict`), and structured JSON error responses
- Request logging middleware (`middlewares/index.js`) and `/health` check endpoint
- Automated integration tests using Node's built-in `node:test` runner

## Tech Stack

- **Runtime:** Node.js
- **Framework:** Express 5
- **Database:** MongoDB with Mongoose

## Getting Started

### Prerequisites

- Node.js 18+ (tested on Node.js 26)
- MongoDB running locally or a MongoDB connection URI

### Installation

```bash
npm install
cp .env.example .env
```

### Running the Server

```bash
# Development (with nodemon)
npm run dev

# Production
npm start
```

The server listens on `http://localhost:8000` by default (configurable via `PORT` and `MONGODB_URI`).

### Running Tests

```bash
npm test
```

## API Endpoints

| Method | Endpoint | Description |
| --- | --- | --- |
| `GET` | `/health` | Health check |
| `GET` | `/api/users` | Get all users |
| `POST` | `/api/users` | Create a new user |
| `GET` | `/api/users/:id` | Get a user by ID |
| `PATCH` | `/api/users/:id` | Update user fields by ID |
| `DELETE` | `/api/users/:id` | Delete a user by ID |

### Example: Create User

```bash
curl -X POST http://localhost:8000/api/users \
  -H "Content-Type: application/json" \
  -d '{
    "firstName": "Monika",
    "lastName": "Yadav",
    "email": "monika@example.com",
    "jobTitle": "Software Developer",
    "gender": "Female"
  }'
```
