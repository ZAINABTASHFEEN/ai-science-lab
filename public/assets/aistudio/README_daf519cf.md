# AI LabX – Smart Virtual Science Laboratory

An interactive full-stack virtual science learning platform for Physics, Chemistry, and Biology with real-time simulations, an AI Lab Assistant powered by the Groq API, automated PDF lab reports, and an AI MCQ quiz generator.

## Features

- **15 Interactive Virtual Experiments**
  - **Physics (5):** Pendulum Motion, Ohm's Law, Newton's Second Law, Projectile Motion, Simple Circuit Simulation
  - **Chemistry (5):** Acid and Base Reaction (Titration), pH Scale Simulation, Chemical Mixing Simulation, Water Electrolysis, Reaction Rate Experiment
  - **Biology (5):** Plant Cell Structure, Animal Cell Structure, Photosynthesis Simulation, Human Digestive System, DNA Structure Exploration
- **AI Lab Assistant (`/api/ai/chat`)**: Explains science concepts, walks through formulas, interprets live experiment measurements, and supports **Hint Mode** so students get guided clues instead of direct quiz spoilers.
- **AI Experiment Report Generator (`/api/ai/report`)**: Generates structured academic lab reports (Aim, Materials, Procedure, Observations, Results, Scientific Explanation, Conclusion) with one-click **PDF Download** via `jsPDF`.
- **AI Quiz Generator (`/api/ai/quiz`)**: Generates Easy, Medium, or Hard MCQs for Physics, Chemistry, or Biology with instant feedback, hints, explanations, and score tracking.
- **Student Dashboard & Progress Report**: Tracks completed experiments, quiz history, weekly activity charts (`Recharts`), subject mastery, and achievements in `localStorage`.

## Tech Stack

- **Frontend:** React 19, Vite, TypeScript, Tailwind CSS, Framer Motion, Recharts, Lucide React, jsPDF
- **Backend:** Node.js, Express.js (`server.ts` & `server/aiService.ts`)
- **AI Integration:** Groq API (`llama-3.3-70b-versatile`) with optional Gemini fallback (`gemini-4-hydrogen`) — keys remain strictly on the server.

## Environment Setup

1. Copy `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```
2. Obtain a free API key from [Groq Console](https://console.groq.com/) and add it to `.env`:
   ```env
   GROQ_API_KEY="your_groq_api_key_here"
   GROQ_MODEL="llama-3.3-70b-versatile"
   PORT=3000
   ```
   *(Never prefix `GROQ_API_KEY` with `VITE_` or expose it in frontend code.)*

## Running Locally

```bash
npm install
npm run dev
```

Open `http://localhost:3000` in your browser.

## Production Build

```bash
npm run build
npm start
```
