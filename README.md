# Aptitude Test Platform

A professional MERN stack platform for creating aptitude tests, administering timed exams, auto-grading objective questions, and reviewing results.

## Features

- Educator dashboard with live metrics
- Question bank with MCQ, true/false, short-answer, and descriptive questions
- Test generation with randomized question order and time limits
- Student exam screen with countdown timer and submission flow
- Instant scoring for objective questions
- Structured review queue for subjective answers
- MongoDB data models ready for users, questions, tests, and attempts

## Project Structure

```text
client/   React frontend
server/   Express API and MongoDB models
```

## Setup

```bash
npm run install-all
```

Create `server/.env`:

```env
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/aptitude_test_platform
CLIENT_URL=http://localhost:5173
```

Run the app:

```bash
npm run dev
```

Frontend: `http://localhost:5173`

Backend health check: `http://localhost:5000/api/health`
