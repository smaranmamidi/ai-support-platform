from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from services import openai_service

router = APIRouter()


class SuggestReplyRequest(BaseModel):
    ticket_id: str
    conversation: str


class SummarizeRequest(BaseModel):
    conversation: str


class ClassifyRequest(BaseModel):
    subject: str
    body: str


class SentimentRequest(BaseModel):
    text: str


def _wrap(fn, *args):
    try:
        return fn(*args)
    except RuntimeError as e:
        # Missing API key, etc. — a config problem, not a client error.
        raise HTTPException(status_code=503, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=502, detail=f"AI provider error: {e}")


@router.post("/suggest-reply")
def suggest_reply(req: SuggestReplyRequest):
    suggestion = _wrap(openai_service.suggest_reply, req.conversation)
    return {"ticket_id": req.ticket_id, "suggestion": suggestion}


@router.post("/summarize")
def summarize(req: SummarizeRequest):
    summary = _wrap(openai_service.summarize, req.conversation)
    return {"summary": summary}


@router.post("/classify")
def classify(req: ClassifyRequest):
    result = _wrap(openai_service.classify, req.subject, req.body)
    return result


@router.post("/sentiment")
def analyze_sentiment(req: SentimentRequest):
    result = _wrap(openai_service.sentiment, req.text)
    return {"sentiment": result}
