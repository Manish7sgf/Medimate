from __future__ import annotations

import base64
import io
import logging
from typing import List, Tuple

from app.core.config import get_settings
from app.schemas.api import FileAttachment

logger = logging.getLogger(__name__)

ALLOWED_EXTENSIONS = (".pdf", ".txt", ".md", ".csv")

try:
    import pdfplumber  # type: ignore[import-untyped]
except ImportError:
    pdfplumber = None


def extract_text_from_attachments(files: List[FileAttachment]) -> Tuple[str, List[str]]:
    """
    Safely decode and extract text from uploaded PDF/TXT/MD/CSV attachments.
    Enforces max size and max PDF page guardrails.
    Returns (combined_text, attachment_names).
    """
    settings = get_settings()
    max_bytes = settings.MAX_UPLOAD_MB * 1024 * 1024
    extracted_sections: List[str] = []
    names: List[str] = []

    for attachment in files[:3]:  # Limit to 3 files per message
        filename = attachment.name.strip() or "document"
        lower = filename.lower()
        names.append(filename)

        content = attachment.content
        if content.startswith("data:") and "," in content:
            content = content.split(",", 1)[1]

        try:
            raw_bytes = base64.b64decode(content, validate=False)
        except Exception:
            extracted_sections.append(f"[{filename}] Could not decode attachment.")
            continue

        if len(raw_bytes) > max_bytes:
            extracted_sections.append(
                f"[{filename}] Skipped: exceeds {settings.MAX_UPLOAD_MB} MB upload limit."
            )
            continue

        if lower.endswith(".pdf"):
            extracted_sections.append(f"[{filename}]\n{_extract_pdf(raw_bytes, settings.MAX_PDF_PAGES)}")
        elif lower.endswith(ALLOWED_EXTENSIONS):
            text = raw_bytes.decode("utf-8", errors="ignore").strip()
            extracted_sections.append(f"[{filename}]\n{text[:5000]}" if text else f"[{filename}] Empty text file.")
        else:
            extracted_sections.append(
                f"[{filename}] Uploaded (text preview not supported for this file type; PDF/TXT/MD supported)."
            )

    return "\n\n".join(extracted_sections).strip(), names


def _extract_pdf(raw_bytes: bytes, max_pages: int) -> str:
    if pdfplumber is None:
        return "[PDF extraction library unavailable on server]"
    try:
        chunks: List[str] = []
        with pdfplumber.open(io.BytesIO(raw_bytes)) as pdf:
            for idx, page in enumerate(pdf.pages[:max_pages]):
                page_text = (page.extract_text() or "").strip()
                if page_text:
                    chunks.append(f"--- Page {idx + 1} ---\n{page_text}")
        return "\n\n".join(chunks) if chunks else "[No selectable text found in PDF]"
    except Exception as exc:
        logger.warning("PDF extraction error: %s", exc)
        return f"[Failed to read PDF: {exc}]"
