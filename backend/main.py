import os
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
from backend.faq_engine import FAQEngine

# Resolve paths relative to this file
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
FAQS_PATH = os.path.join(BASE_DIR, "faqs.json")
FRONTEND_DIR = os.path.join(os.path.dirname(BASE_DIR), "frontend")

# Initialize FastAPI app
app = FastAPI(
    title="Aetheris Cyber-Assistant FAQ Bot",
    description="NLP-powered chatbot using TF-IDF and Cosine Similarity for FAQ retrieval.",
    version="1.0.0"
)

# Enable CORS for development
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Initialize FAQ Engine
faq_engine = FAQEngine(FAQS_PATH)

# Request validation schema
class ChatQuery(BaseModel):
    message: str
    threshold: float = 0.25

# API Endpoints
@app.post("/api/chat")
async def chat_endpoint(query: ChatQuery):
    if not query.message.strip():
        raise HTTPException(status_code=400, detail="Message content cannot be empty.")
        
    match, score = faq_engine.query(query.message, threshold=query.threshold)
    
    if match:
        return {
            "matched": True,
            "id": match["id"],
            "question": match["question"],
            "answer": match["answer"],
            "category": match["category"],
            "score": round(score, 4)
        }
    else:
        # Fun sci-fi fallback answers depending on input length or context
        return {
            "matched": False,
            "id": None,
            "question": None,
            "answer": "I'm sorry, my sub-space neural matrix cannot locate a match for that query in our active timeline databases. Could you rephrase your question, or select one of the suggested topics in the panel?",
            "category": "None",
            "score": round(score, 4)
        }

@app.get("/api/faqs")
async def get_faqs():
    # Return all FAQs for UI loading (e.g. suggestion list)
    return faq_engine.faqs

# Mount frontend static files
# Note: Ensure the frontend directory exists before running
if not os.path.exists(FRONTEND_DIR):
    os.makedirs(FRONTEND_DIR)

app.mount("/", StaticFiles(directory=FRONTEND_DIR, html=True), name="frontend")
