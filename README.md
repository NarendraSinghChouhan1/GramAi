# GramAI

GramAI is a cutting-edge language learning platform designed to help users improve their English communication skills using AI-powered tools. The platform provides real-time personalized feedback on pronunciation mistakes, grammatical errors, word choice suggestions, and more. With interactive features such as games and quizzes, GramAI makes learning English engaging and fun.

## Features

- **Real-time Feedback:** GramAI uses advanced AI algorithms to give real-time feedback on pronunciation, grammar, and vocabulary.
- **Personalized Learning:** The platform tailors its feedback and suggestions based on individual progress and learning patterns.
- **Interactive Games & Quizzes:** Engaging activities to help reinforce learning and test comprehension.
- **Comprehensive Reports:** Track your progress with detailed analytics on language skills and improvement areas.
- **Pronunciation Correction:** Corrects and suggests improvements for better pronunciation and fluency.

## Live Demo

Deployed Link: https://gramaianewwaytolearn.netlify.app/

## Tech Stack

- **Frontend:** React 18, Vite, React Router, Chart.js, Firebase Auth
- **Backend:** FastAPI (Python), Groq API (LLM), AssemblyAI (speech-to-text)

## Installation

### Prerequisites

- **Node.js** (v18+)
- **Python 3.9+** (for the backend)

### Frontend Setup

1. Clone the repository:

   ```bash
   git clone https://github.com/yourusername/GramAI.git
   cd GramAI
   ```

2. Install dependencies:

   ```bash
   npm install
   ```

3. Set your backend URL (optional, defaults to `http://localhost:8000`):

   ```bash
   cp .env.example .env
   ```

4. Start the dev server:

   ```bash
   npm run dev
   ```

### Backend Setup

1. Create a virtual environment and install dependencies:

   ```bash
   cd backend
   python3 -m venv venv
   source venv/bin/activate
   pip install -r requirements.txt
   ```

2. Configure your API keys and Groq model via environment variables:

   ```bash
   export ASSEMBLYAI_API_KEY=your_key
   export GROQ_API_KEY=your_groq_key
   export CORS_ORIGINS=https://your-frontend-domain.com
   ```

3. Run the server:

   ```bash
   uvicorn app:app --reload
   ```

> Note: The backend uses the Groq API for AI feedback and scoring.
> Override the default model (`llama-3.3-70b-versatile`) with the `GROQ_MODEL`
> environment variable.

## Firebase

Firebase is used for authentication. Configure your credentials in `firebase.js`.

## License

All rights reserved.
