const pdfParse = require("pdf-parse");
const mammoth = require("mammoth");

const extractTextFromBuffer = async (buffer, filename) => {
  try {
    const nameLower = filename.toLowerCase();

    // ✅ Handle DOCX
    if (nameLower.endsWith(".docx")) {
      const result = await mammoth.extractRawText({ buffer });
      return result.value;
    }

    // ✅ Handle PDF
    if (nameLower.endsWith(".pdf")) {
      const data = await pdfParse(buffer);
      return data.text;
    }

    // ✅ Other files — return empty string
    return "";
  } catch (err) {
    console.error("Text extraction error:", err.message);
    return "";
  }
};

module.exports = extractTextFromBuffer;