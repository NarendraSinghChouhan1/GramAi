from fastapi import FastAPI, UploadFile, File
from fastapi.responses import JSONResponse
from pydantic import BaseModel
import threading
from record_mic import record_audio
from api_02 import upload, save_transcript
import os
import random
import json
import requests
from api_secrets import GROQ_API_KEY as SECRET_GROQ_API_KEY

GROQ_API_URL = "https://api.groq.com/openai/v1/chat/completions"
GROQ_API_KEY = os.environ.get("GROQ_API_KEY") or SECRET_GROQ_API_KEY
GROQ_MODEL = os.environ.get("GROQ_MODEL", "llama-3.3-70b-versatile")

def groq_chat(messages, temperature=0):
    """Call the Groq API and return the response content."""
    if not GROQ_API_KEY:
        raise RuntimeError(
            "GROQ_API_KEY is not set. Add it to your environment (e.g. .env) or "
            "backend/api_secrets.py."
        )
    headers = {
        "Authorization": f"Bearer {GROQ_API_KEY}",
        "Content-Type": "application/json",
    }
    payload = {
        "model": GROQ_MODEL,
        "messages": messages,
        "stream": False,
        "temperature": temperature,
    }
    try:
        resp = requests.post(
            GROQ_API_URL,
            json=payload,
            headers=headers,
            timeout=120,
        )
        resp.raise_for_status()
        return resp.json()["choices"][0]["message"]["content"]
    except Exception as e:
        print(f"Groq API error: {e}")
        raise

app = FastAPI()

from fastapi.middleware.cors import CORSMiddleware

# Allow any local dev origins, or override with CORS_ORIGINS (comma-separated)
# in production (e.g. CORS_ORIGINS=https://gramaianewwaytolearn.netlify.app).
default_origins = ["http://localhost:5173", "http://127.0.0.1:5173"]
cors_origins = os.environ.get("CORS_ORIGINS", ",".join(default_origins)).split(",")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[o.strip() for o in cors_origins if o.strip()],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

recording_thread = None
recording_active = False
recorded_filename = "output.wav"


class TranscriptionResponse(BaseModel):
    message: str
    content: str = ""


def process_audio():
    global recorded_filename
    audio_url = upload(recorded_filename)
    save_transcript(audio_url, "file_title")


@app.post("/start-recording")
def start_recording():
    global recording_thread, recording_active

    if recording_active:
        return JSONResponse(
            status_code=400, content={"message": "Recording is already in progress."}
        )

    recording_active = True
    recording_thread = threading.Thread(
        target=record_audio, args=(recorded_filename, lambda: recording_active)
    )
    recording_thread.start()
    return {"message": "Recording started."}


@app.post("/stop-recording", response_model=TranscriptionResponse)
def stop_recording():
    global recording_active

    if not recording_active:
        return JSONResponse(
            status_code=400, content={"message": "No recording in progress to stop."}
        )

    recording_active = False

    if recording_thread and recording_thread.is_alive():
        recording_thread.join()

    process_audio()

    output_file = "file_title.txt"
    if os.path.exists(output_file):
        with open(output_file, "r") as file:
            content = file.read()
        return TranscriptionResponse(message="Recording stopped.", content=content)
    else:
        return TranscriptionResponse(
            message="Recording stopped, but no transcription found."
        )


@app.get("/get-transcription", response_model=TranscriptionResponse)
def get_transcription():
    output_file = "file_title.txt"

    if os.path.exists(output_file):
        with open(output_file, "r") as file:
            transcription_content = file.read()

        analysis_prompt = (
            "You are given a response from a transcription API with start time, "
            "end time, and confidence score of words spoken. Analyse the data and "
            "respond ONLY with valid JSON in this format: "
            '{"fluency_score": <int 0-100 based on start/end times>, '
            '"pronunciation_score": <int 0-100 based on confidence scores>, '
            '"mispronounced": [<list of words with confidence < 0.85, no duplicates>]}. '
            "No extra text, just the JSON."
        )

        enhanced_response = groq_chat(
            [{"role": "user", "content": f"{analysis_prompt}\n\nTranscription:\n{transcription_content}"}],
            temperature=0,
        )
        print("enhanced_response", enhanced_response)
        return TranscriptionResponse(
            message="Transcription retrieved successfully.", content=enhanced_response
        )
    else:
        return TranscriptionResponse(
            message="No transcription available.", content=""
        )


books = [
    {"name": "Ikigai", "image": "/images/ikigai.jpg", "pdfUrl": "/pdf/ikigai.pdf"},
    {"name": "The Art of Happiness", "image": "/images/happiness.jpg", "pdfUrl": "/pdf/art_of_happiness.pdf"},
    {"name": "Anne Frank", "image": "/images/anne.jpg", "pdfUrl": "/pdf/anne_frank.pdf"},
    {"name": "The Conch Bearer", "image": "/images/bearer.jpg", "pdfUrl": "/pdf/conch_bearer.pdf"},
    {"name": "The Alchemist", "image": "/images/alchemist.jpg", "pdfUrl": "/pdf/alchemist.pdf"},
    {"name": "12 Rules for Life", "image": "/images/rules_12.jpg", "pdfUrl": "/pdf/rules_12.pdf"}
]


class SummaryResponse(BaseModel):
    summary: str


@app.get("/get-summary", response_model=SummaryResponse)
async def get_summary(book: str):
    book_found = next((b for b in books if b["name"].lower() == book.lower()), None)

    if not book_found:
        return JSONResponse(status_code=404, content={"error": "Book not found"})

    summary = groq_chat(
        [{"role": "user", "content": f"Give a summary of the book '{book_found['name']}'"}],
        temperature=0,
    )
    print("summary", summary)
    return SummaryResponse(summary=summary)


class FeedbackResponse(BaseModel):
    transcription: str
    grammar_feedback: str
    suggested_sentence: str


@app.post("/speech/feedback", response_model=FeedbackResponse)
async def analyze_speech(request: dict):
    speech_text = request.get("speech_text", "")

    if not speech_text.isascii():
        return JSONResponse(
            status_code=400,
            content={"error": "Non-English speech detected. Please speak in English."},
        )

    prompt = (
        "Analyze this English transcription for grammar issues (not capitalization "
        "and full stops, but any other general issues). "
        "Note: Don't respond with analysis if the text is in Hinglish or any other language. "
        "Respond only if it is in English; if any other language, respond with the exact "
        "text 'Speak in English'.\n\n"
        f"Transcription:\n{speech_text}\n\n"
        "Respond ONLY with valid JSON (no markdown, no extra text) in this format:\n"
        '{"grammar_feedback": "<short feedback on the grammar issues found>", '
        '"suggested_sentence": "<a corrected version of the transcription, fixing grammar issues>"}\n'
        "If the text is not English, return the JSON with grammar_feedback and "
        "suggested_sentence both set to 'Speak in English'."
    )

    try:
        feedback = groq_chat([{"role": "user", "content": prompt}], temperature=0)
        feedback = feedback.strip()
        if feedback.startswith("```"):
            feedback = feedback.split("\n", 1)[1]
            if feedback.endswith("```"):
                feedback = feedback[:-3]
            feedback = feedback.strip()

        try:
            data = json.loads(feedback)
            grammar_feedback = data.get("grammar_feedback", feedback)
            suggested_sentence = data.get("suggested_sentence", "")
        except json.JSONDecodeError:
            grammar_feedback = feedback
            suggested_sentence = ""

        return FeedbackResponse(
            transcription=speech_text,
            grammar_feedback=grammar_feedback,
            suggested_sentence=suggested_sentence,
        )
    except Exception as e:
        print(f"Error with Ollama: {e}")
        return FeedbackResponse(
            transcription=speech_text,
            grammar_feedback="Error generating feedback.",
            suggested_sentence="",
        )


class PronunciationCheckRequest(BaseModel):
    target_text: str
    spoken_text: str


class PronunciationCheckResponse(BaseModel):
    overall_score: int = 0
    accuracy_score: int = 0
    fluency_score: int = 0
    spoken_text: str = ""
    target_text: str = ""
    mispronounced_words: list = []
    feedback: str = ""
    tips: list = []


@app.post("/api/pronunciation-check", response_model=PronunciationCheckResponse)
async def check_pronunciation(request: PronunciationCheckRequest):
    target = request.target_text.strip()
    spoken = request.spoken_text.strip()

    if not target or not spoken:
        return JSONResponse(status_code=400, detail="Both target_text and spoken_text are required.")

    prompt_text = f"""You are an English pronunciation coach. Compare the target sentence with what the user actually spoke.

Target sentence: "{target}"
User spoke: "{spoken}"

Analyze the pronunciation and respond ONLY with valid JSON (no markdown, no extra text) in this exact format:
{{
  "overall_score": <integer 0-100>,
  "accuracy_score": <integer 0-100 based on how many words matched>,
  "fluency_score": <integer 0-100 based on completeness and flow>,
  "mispronounced_words": [<list of objects with "word" and "suggestion" fields for words that were wrong or missing, use phonetic hints as suggestion>],
  "feedback": "<2-3 sentence overall feedback on their pronunciation>",
  "tips": [<list of 2-3 specific improvement tips>]
}}

Scoring guidelines:
- accuracy_score: Compare word-by-word. +10 for each correct word, penalties for wrong/missing/extra words
- fluency_score: Based on completeness - did they say all the words? Any extra filler words?
- overall_score: Weighted average (60% accuracy + 40% fluency)
- mispronounced_words: List words that were wrong, missing, or significantly altered. Include a phonetic suggestion.
- Be encouraging but honest in feedback.
- Tips should be specific and actionable."""

    try:
        response_text = groq_chat(
            [{"role": "user", "content": prompt_text}],
            temperature=0,
        )
        response_text = response_text.strip()

        if response_text.startswith("```"):
            response_text = response_text.split("\n", 1)[1]
            if response_text.endswith("```"):
                response_text = response_text[:-3]
            response_text = response_text.strip()

        data = json.loads(response_text)

        return PronunciationCheckResponse(
            overall_score=min(100, max(0, int(data.get("overall_score", 0)))),
            accuracy_score=min(100, max(0, int(data.get("accuracy_score", 0)))),
            fluency_score=min(100, max(0, int(data.get("fluency_score", 0)))),
            spoken_text=spoken,
            target_text=target,
            mispronounced_words=data.get("mispronounced_words", []),
            feedback=data.get("feedback", ""),
            tips=data.get("tips", []),
        )
    except json.JSONDecodeError:
        return JSONResponse(status_code=500, detail="Failed to parse AI response. Please try again.")
    except Exception as e:
        print(f"Error in pronunciation check: {e}")
        return JSONResponse(status_code=500, detail="An error occurred during analysis. Please try again.")


collection = None

# Optional MongoDB connection (enable by setting MONGO_URI).
try:
    if os.environ.get("MONGO_URI"):
        from pymongo import MongoClient

        mongo_client = MongoClient(os.environ["MONGO_URI"])
        db = mongo_client["gramai_database"]
        collection = db["pronunciation_texts"]
except Exception as e:
    print(f"MongoDB connection failed (using fallback sentences): {e}")
    collection = None

easy_sentences = [
    "The cat is on the mat.",
    "She likes to read books.",
    "He plays football every day.",
    "I have a red apple.",
    "The sun is bright today."
]

medium_sentences = [
    "The quick brown fox jumps over the lazy dog.",
    "She traveled to many countries last year.",
    "They enjoy hiking in the mountains during the weekends.",
    "The library has an extensive collection of rare manuscripts.",
    "Environmental conservation requires collective action from all communities."
]

hard_sentences = [
    "Despite the challenges, he managed to finish the project ahead of the deadline.",
    "The research findings suggested that the correlation between the variables was not statistically significant.",
    "The complexity of the problem required an innovative solution to achieve optimal results.",
    "The juxtaposition of contemporary architectural elements with historical facades creates a fascinating urban landscape.",
    "Metamorphosis, an enigmatic phenomenon observed in entomology, exemplifies the intricate biological processes governing insect development."
]


@app.get("/get-random-sentence")
async def get_random_sentence(level: str):
    if level not in ["Easy", "Medium", "Hard"]:
        return {"error": "Invalid level"}

    try:
        if collection is not None:
            query = {level.lower() + 'text': {"$exists": True}}
            documents = list(collection.find(query))
            if documents:
                selected_document = random.choice(documents)
                return {"text": selected_document.get(level.lower() + 'text')}
    except Exception as e:
        print(f"MongoDB fallback: {e}")

    fallback = {
        "Easy": easy_sentences,
        "Medium": medium_sentences,
        "Hard": hard_sentences,
    }
    return {"text": random.choice(fallback[level])}
