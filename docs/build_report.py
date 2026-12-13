#!/usr/bin/env python3
"""Build docs/FINAL_REPORT.pdf from docs/FINAL_REPORT.md (ReportLab, A4)."""
import html, re, sys
from pathlib import Path
sys.path.insert(0, "/tmp/pylibs")
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import mm
from reportlab.lib import colors
from reportlab.platypus import (SimpleDocTemplate, Paragraph, Spacer, Table,
                                TableStyle, HRFlowable, PageBreak, KeepTogether)

ROOT = Path(__file__).resolve().parent
MD = (ROOT / "FINAL_REPORT.md").read_text(encoding="utf-8")
OUT = ROOT / "FINAL_REPORT.pdf"

S = {
 "title": ParagraphStyle("title", fontName="Helvetica-Bold", fontSize=22, leading=28, spaceAfter=14, textColor=colors.HexColor("#1a1a1a")),
 "h2": ParagraphStyle("h2", fontName="Helvetica-Bold", fontSize=15, leading=19, spaceBefore=16, spaceAfter=8, textColor=colors.HexColor("#b34a00")),
 "h3": ParagraphStyle("h3", fontName="Helvetica-Bold", fontSize=12, leading=16, spaceBefore=12, spaceAfter=6),
 "body": ParagraphStyle("body", fontName="Helvetica", fontSize=10.5, leading=15, spaceAfter=7, alignment=4),
 "li": ParagraphStyle("li", parent=ParagraphStyle("b", fontName="Helvetica", fontSize=10.5, leading=15), leftIndent=14, bulletIndent=4, spaceAfter=4),
 "quote": ParagraphStyle("quote", fontName="Helvetica-Oblique", fontSize=10, leading=14, leftIndent=12, spaceAfter=7, textColor=colors.HexColor("#444444")),
 "cell": ParagraphStyle("cell", fontName="Helvetica", fontSize=8.5, leading=11),
 "cellh": ParagraphStyle("cellh", fontName="Helvetica-Bold", fontSize=8.5, leading=11, textColor=colors.white),
 "code": ParagraphStyle("code", fontName="Courier", fontSize=8.5, leading=11, leftIndent=10, spaceAfter=7),
}

def inline(t):
    t = html.escape(t)
    t = re.sub(r"\*\*(.+?)\*\*", r"<b>\1</b>", t)
    t = re.sub(r"(?<!\*)\*([^*\n]+?)\*(?!\*)", r"<i>\1</i>", t)
    t = re.sub(r"`([^`]+?)`", r'<font face="Courier" size="9">\1</font>', t)
    t = re.sub(r"\[([^\]]+)\]\((https?://[^)]+)\)", r'<link href="\2" color="#b34a00">\1</link>', t)
    return t

story, lines, i = [], MD.splitlines(), 0
first_heading = True
while i < len(lines):
    line = lines[i].rstrip()
    if not line.strip():
        i += 1; continue
    if line.startswith("```"):
        buf = []; i += 1
        while i < len(lines) and not lines[i].startswith("```"):
            buf.append(html.escape(lines[i])); i += 1
        i += 1
        story.append(Paragraph("<br/>".join(buf) or " ", S["code"])); continue
    if re.match(r"^\|.*\|\s*$", line):  # table
        rows = []
        while i < len(lines) and re.match(r"^\|.*\|\s*$", lines[i].strip()):
            cells = [c.strip() for c in lines[i].strip().strip("|").split("|")]
            if not all(re.match(r"^:?-{2,}:?$", c) for c in cells):
                rows.append(cells)
            i += 1
        if rows:
            ncol = max(len(r) for r in rows)
            data = [[Paragraph(inline(c), S["cellh"] if ri == 0 else S["cell"]) for c in r + [""]*(ncol-len(r))]
                    for ri, r in enumerate(rows)]
            t = Table(data, colWidths=[(170*mm)/ncol]*ncol, repeatRows=1)
            t.setStyle(TableStyle([
                ("BACKGROUND", (0,0), (-1,0), colors.HexColor("#b34a00")),
                ("GRID", (0,0), (-1,-1), 0.4, colors.HexColor("#cccccc")),
                ("ROWBACKGROUNDS", (0,1), (-1,-1), [colors.white, colors.HexColor("#f7f2ee")]),
                ("VALIGN", (0,0), (-1,-1), "TOP"),
                ("TOPPADDING", (0,0), (-1,-1), 4), ("BOTTOMPADDING", (0,0), (-1,-1), 4),
                ("LEFTPADDING", (0,0), (-1,-1), 5), ("RIGHTPADDING", (0,0), (-1,-1), 5),
            ]))
            story += [t, Spacer(1, 8)]
        continue
    m = re.match(r"^(#{1,3})\s+(.*)", line)
    if m:
        lvl, txt = len(m.group(1)), m.group(2)
        if lvl == 1 and first_heading:
            story += [Spacer(1, 30*mm), Paragraph(inline(txt), S["title"])]
            first_heading = False
        elif lvl == 2 and re.match(r"^[1-8]\.|^Appendix", txt):
            story.append(Paragraph(inline(txt), S["h2"]))
        else:
            story.append(Paragraph(inline(txt), S["h2"] if lvl == 2 else S["h3"]))
        i += 1; continue
    if re.match(r"^-{3,}$", line):
        story.append(HRFlowable(width="100%", color=colors.HexColor("#dddddd"), spaceAfter=8)); i += 1; continue
    if line.startswith(">"):
        buf = []
        while i < len(lines) and lines[i].startswith(">"):
            buf.append(lines[i].lstrip("> ").strip()); i += 1
        story.append(Paragraph(inline(" ".join(buf)), S["quote"])); continue
    m = re.match(r"^(\s*)([-*]|\d+\.)\s+(.*)", line)
    if m:
        bullet = "•" if m.group(2) in "-*" else m.group(2)
        txt = m.group(3); i += 1
        while i < len(lines) and re.match(r"^\s{2,}\S", lines[i]) and not re.match(r"^\s*([-*]|\d+\.)\s", lines[i]):
            txt += " " + lines[i].strip(); i += 1
        story.append(Paragraph(inline(txt), S["li"], bulletText=bullet)); continue
    buf = [line.strip()]; i += 1
    while i < len(lines) and lines[i].strip() and not re.match(r"^(#{1,3}\s|>|[-*]\s|\d+\.\s|\||```|-{3,}$)", lines[i].strip()):
        buf.append(lines[i].strip()); i += 1
    story.append(Paragraph(inline(" ".join(buf)), S["body"]))

def footer(canvas, doc):
    canvas.saveState()
    canvas.setFont("Helvetica", 8); canvas.setFillColor(colors.HexColor("#888888"))
    canvas.drawString(20*mm, 12*mm, "FORGE FITNESS — Final Report")
    canvas.drawRightString(190*mm, 12*mm, f"Page {doc.page}")
    canvas.restoreState()

SimpleDocTemplate(str(OUT), pagesize=A4, leftMargin=20*mm, rightMargin=20*mm,
                  topMargin=18*mm, bottomMargin=18*mm,
                  title="FORGE FITNESS — Final Report", author="Hamza").build(story, onFirstPage=footer, onLaterPages=footer)
print("built", OUT, OUT.stat().st_size)
