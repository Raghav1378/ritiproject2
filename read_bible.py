import docx

def read_docx(file_path):
    doc = docx.Document(file_path)
    fullText = []
    for para in doc.paragraphs:
        fullText.append(para.text)
    return '\n'.join(fullText)

text = read_docx("c:/Users/91800/Desktop/riti_project_2/Manthaan OS Technical Bible.docx")
with open("bible_text.txt", "w", encoding="utf-8") as f:
    f.write(text)
print("Saved to bible_text.txt")
