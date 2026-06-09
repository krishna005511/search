import os
import fitz  # PyMuPDF
import docx
import pptx
import openpyxl
import pytesseract
from PIL import Image
from app.config import settings
from app.utils.logger import logger

class DocumentExtractor:
    def __init__(self):
        # Configure Tesseract path if set in environment (specifically for Windows local runs)
        if settings.TESSERACT_CMD:
            pytesseract.pytesseract.tesseract_cmd = settings.TESSERACT_CMD
            logger.info(f"Configured Tesseract path: {settings.TESSERACT_CMD}")

    def extract_text(self, filepath: str) -> str:
        """Extract text from any supported file format. Safe against failures."""
        if not os.path.exists(filepath):
            logger.error(f"File not found for extraction: {filepath}")
            return ""

        ext = os.path.splitext(filepath)[1].lower()
        
        try:
            if ext == ".pdf":
                return self._extract_pdf(filepath)
            elif ext in [".docx", ".doc"]:
                return self._extract_docx(filepath)
            elif ext in [".pptx", ".ppt"]:
                return self._extract_pptx(filepath)
            elif ext in [".xlsx", ".xls"]:
                return self._extract_xlsx(filepath)
            elif ext in [".png", ".jpg", ".jpeg", ".tiff", ".bmp"]:
                return self._extract_image(filepath)
            else:
                # Code files, plain text, csv, json, xml, markdown, etc.
                return self._extract_text_file(filepath)
        except Exception as e:
            logger.error(f"Failed to extract text from {filepath} (extension: {ext}): {e}")
            return ""

    def _extract_pdf(self, filepath: str) -> str:
        text = ""
        with fitz.open(filepath) as doc:
            for page in doc:
                text += page.get_text()
        return text

    def _extract_docx(self, filepath: str) -> str:
        doc = docx.Document(filepath)
        text = "\n".join([p.text for p in doc.paragraphs])
        # Include table cells if present
        table_text = []
        for table in doc.tables:
            for row in table.rows:
                for cell in row.cells:
                    table_text.append(cell.text)
        if table_text:
            text += "\n" + "\n".join(table_text)
        return text

    def _extract_pptx(self, filepath: str) -> str:
        prs = pptx.Presentation(filepath)
        text_runs = []
        for slide in prs.slides:
            for shape in slide.shapes:
                if hasattr(shape, "text") and shape.text.strip():
                    text_runs.append(shape.text)
        return "\n".join(text_runs)

    def _extract_xlsx(self, filepath: str) -> str:
        wb = openpyxl.load_workbook(filepath, read_only=True, data_only=True)
        text_runs = []
        for sheet in wb.worksheets:
            for row in sheet.iter_rows(values_only=True):
                # Concatenate row values
                row_str = " ".join([str(val) for val in row if val is not None])
                if row_str.strip():
                    text_runs.append(row_str)
        return "\n".join(text_runs)

    def _extract_image(self, filepath: str) -> str:
        try:
            with Image.open(filepath) as img:
                return pytesseract.image_to_string(img)
        except Exception as e:
            logger.warning(f"Tesseract OCR failed on image {filepath}: {e}. Ensure Tesseract is installed and configured.")
            return ""

    def _extract_text_file(self, filepath: str) -> str:
        # Read file with safety fallback to ignore decoding errors
        with open(filepath, "r", encoding="utf-8", errors="ignore") as f:
            return f.read()

document_extractor = DocumentExtractor()
