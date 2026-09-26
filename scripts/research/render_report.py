"""Produce the same report in PDF, Markdown and self-contained HTML (images embedded)."""
import base64
import html
import hashlib
import io
import os
import re
import tempfile
from functools import lru_cache
from pathlib import Path

os.environ.setdefault('MPLCONFIGDIR', str(Path(tempfile.gettempdir()) / 'peter-math-mpl'))
import matplotlib
matplotlib.use('Agg')
from matplotlib.font_manager import FontProperties
from matplotlib.mathtext import MathTextParser, math_to_image

from reportlab.lib import colors
from reportlab.lib.enums import TA_LEFT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, PageBreak, Image, Table, TableStyle, KeepTogether, Flowable
from PIL import Image as PILImage

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'research/peter-lab-2026-09'
PDF = ROOT / 'output/pdf/peter-lab-research-2026-09-model-1.pdf'
MATH_CACHE = ROOT / 'tmp/pdfs/math'
MATH_PARSER = MathTextParser('path')


@lru_cache(maxsize=1024)
def math_assets(latex, size=14):
    """One STIX layout for embedded PDF fonts and offline SVG/PNG versions."""
    prop = FontProperties(size=size, math_fontfamily='stix')
    source = f'${latex}$'
    layout = MATH_PARSER.parse(source, dpi=72, prop=prop)
    key = hashlib.sha256(f'{size}:{latex}'.encode()).hexdigest()[:24]
    MATH_CACHE.mkdir(parents=True, exist_ok=True)
    png = MATH_CACHE / f'{key}.png'
    # Inline images use 4 pixels per PDF point; display equations are vectors.
    if not png.exists():
        math_to_image(source, png, prop=prop, dpi=288, format='png', color='#222c30')
    svg = io.BytesIO()
    with matplotlib.rc_context({'svg.fonttype': 'path', 'svg.hashsalt': 'peter-report'}):
        math_to_image(source, svg, prop=prop, format='svg', color='#222c30')
    svg_data = re.sub(rb'<dc:date>.*?</dc:date>', b'', svg.getvalue())
    uri = 'data:image/svg+xml;base64,' + base64.b64encode(svg_data).decode()
    return layout, png, uri


class Equation(Flowable):
    """Draw MathText's glyph positions and fraction/radical rules as PDF vectors."""
    def __init__(self, layout, width, number):
        super().__init__()
        self.layout, self.width, self.number = layout, width, number
        self.height = float(layout.height) + 22
        if layout.width > width - 48:
            raise ValueError(f'Equation {number} exceeds the text column; split the expression')
        for font, *_ in layout.glyphs:
            name = 'Math-' + Path(font.fname).stem
            if name not in pdfmetrics.getRegisteredFontNames():
                pdfmetrics.registerFont(TTFont(name, str(font.fname)))

    def draw(self):
        c = self.canv
        c.saveState()
        c.setFillColor(colors.HexColor('#222c30'))
        x0 = (self.width - 38 - self.layout.width) / 2
        y0 = 11 + self.layout.depth
        for font, size, codepoint, glyph_index, x, y in self.layout.glyphs:
            c.setFont('Math-' + Path(font.fname).stem, size)
            c.drawString(x0 + float(x), y0 + float(y), chr(codepoint))
        for x, y, width, height in self.layout.rects:
            c.rect(x0 + float(x), y0 + float(y), float(width), float(height), stroke=0, fill=1)
        c.setFont('ReportJP', 8)
        c.setFillColor(colors.HexColor('#65706b'))
        c.drawRightString(self.width - 2, self.height / 2 - 3, f'({self.number})')
        c.restoreState()


class Report:
    def __init__(self, title, output_dir=None, pdf_path=None, header=None, subject=None):
        self.output_dir = Path(output_dir) if output_dir else OUT
        self.pdf_path = Path(pdf_path) if pdf_path else PDF
        self.header = header or "Peter Lab | 計算モデル 1.0.0 | 本文改訂 2026-09-22"
        self.subject = subject or "26,112 selected organization simulations; paired Monte Carlo analysis"
        font = os.environ.get('PETER_REPORT_FONT', '/System/Library/Fonts/Supplemental/Arial Unicode.ttf')
        if not Path(font).exists():
            raise RuntimeError('Set PETER_REPORT_FONT to a Japanese TrueType font file')
        pdfmetrics.registerFont(TTFont('ReportJP', font))
        self.body = ParagraphStyle('Body', fontName='ReportJP', fontSize=9.6, leading=16.1, spaceAfter=9,
                                   wordWrap='CJK', autoLeading='max', textColor=colors.HexColor('#222c30'), alignment=TA_LEFT)
        self.h1 = ParagraphStyle('H1', parent=self.body, fontSize=18, leading=26, spaceAfter=17)
        self.h2 = ParagraphStyle('H2', parent=self.body, fontSize=12.4, leading=19, spaceBefore=7, spaceAfter=10,
                                 textColor=colors.HexColor('#24594e'), keepWithNext=True)
        self.small = ParagraphStyle('Small', parent=self.body, fontSize=8, leading=12, spaceAfter=10)
        self.cell = ParagraphStyle('Cell', parent=self.body, fontSize=8.1, leading=12.3, spaceAfter=0)
        self.width = A4[0]-88
        self.flow, self.markdown, self.html = [], [], []
        self.equations = []
        self.title = title
        self.section(title, first=True)

    def section(self, title, first=False):
        if not first:
            self.flow.append(PageBreak())
        self.flow.append(Paragraph(html.escape(title), self.h1))
        self.markdown += [f"{'#' if first else '##'} {title}", '']
        self.html += [f'<section><h{1 if first else 2}>{html.escape(title)}</h{1 if first else 2}>']

    def heading(self, title):
        self.flow.append(Paragraph(html.escape(title), self.h2))
        self.markdown += [f'### {title}', '']
        self.html += [f'<h3>{html.escape(title)}</h3>']

    def page(self):
        self.flow.append(PageBreak())
        self.html.append('<div class="page-break"></div>')

    def rich_text(self, text, size):
        """Render $...$ inline math while keeping the prose searchable in the PDF."""
        pdf, web = [], []
        for i, part in enumerate(re.split(r'\$([^$]+)\$', text)):
            if i % 2 == 0:
                pdf.append(html.escape(part))
                web.append(html.escape(part))
            else:
                layout, png, uri = math_assets(part, size)
                pdf.append(f'<img src="{png}" width="{layout.width}" height="{layout.height}" valign="{-layout.depth}"/>')
                web.append(f'<img class="math-inline" src="{uri}" alt="{html.escape(part, quote=True)}" '
                           f'style="width:{layout.width / size:.4f}em;height:{layout.height / size:.4f}em;'
                           f'vertical-align:{-layout.depth / size:.4f}em">')
        return ''.join(pdf), ''.join(web)

    def p(self, text, small=False):
        style = self.small if small else self.body
        pdf, web = self.rich_text(text, style.fontSize)
        paragraph = Paragraph(pdf, style)
        # ReportLab 4.4's CJK breaker calls ord() on each fragment. Images normally
        # have empty text; an object placeholder lets it wrap using the image width.
        # The image callback still paints the formula, never the placeholder glyph.
        for fragment in paragraph.frags:
            if getattr(getattr(fragment, 'cbDefn', None), 'kind', None) == 'img' and not fragment.text:
                fragment.text = '\ufffc'
        self.flow.append(paragraph)
        self.markdown += [text, '']
        self.html += [f'<p>{web}</p>']

    def equation(self, latex, description):
        # Full-size numerators and denominators in display math; prose stays compact.
        latex = latex.replace(r'\frac', r'\dfrac')
        number = len(self.equations) + 1
        layout, _, uri = math_assets(latex)
        self.flow.append(Equation(layout, self.width, number))
        self.markdown += ['$$', latex + rf' \tag{{{number}}}', '$$', '']
        self.html.append(f'<div class="equation" id="eq-{number}"><img src="{uri}" '
                         f'style="width:{layout.width / 14:.4f}em" '
                         f'alt="{html.escape(description + ': ' + latex, quote=True)}">'
                         f'<span>({number})</span></div>')
        self.equations.append({'number': number, 'latex': latex, 'description': description})

    def table(self, headers, rows, widths=None, caption=None):
        if caption:
            self.p(caption, small=True)
        data = [[Paragraph(html.escape(str(value)), self.cell) for value in row] for row in [headers, *rows]]
        widths = [self.width*x/sum(widths) for x in widths] if widths else [self.width/len(headers)]*len(headers)
        table = Table(data, colWidths=widths, repeatRows=1, hAlign='LEFT')
        table.setStyle(TableStyle([
            ('BACKGROUND',(0,0),(-1,0),colors.HexColor('#e8efeb')),
            ('LINEBELOW',(0,0),(-1,0),.7,colors.HexColor('#24594e')),
            ('LINEBELOW',(0,1),(-1,-1),.35,colors.HexColor('#d5ded9')),
            ('VALIGN',(0,0),(-1,-1),'TOP'),
            ('LEFTPADDING',(0,0),(-1,-1),5),('RIGHTPADDING',(0,0),(-1,-1),5),
            ('TOPPADDING',(0,0),(-1,-1),7),('BOTTOMPADDING',(0,0),(-1,-1),7),
        ]))
        self.flow.extend([table, Spacer(1,11)])
        self.markdown += ['| ' + ' | '.join(map(str, headers)) + ' |', '| ' + ' | '.join(['---']*len(headers)) + ' |']
        self.markdown += ['| ' + ' | '.join(map(str,row)) + ' |' for row in rows] + ['']
        self.html += ['<table><thead><tr>'+''.join(f'<th>{html.escape(str(v))}</th>' for v in headers)+'</tr></thead><tbody>'+
                      ''.join('<tr>'+''.join(f'<td>{html.escape(str(v))}</td>' for v in row)+'</tr>' for row in rows)+'</tbody></table>']

    def figure(self, stem, caption):
        path = self.output_dir/'figures'/f'{stem}.png'
        with PILImage.open(path) as img:
            w,h=img.size
        image = Image(str(path), width=self.width, height=self.width*h/w)
        self.flow.append(KeepTogether([image, Spacer(1,7), Paragraph(html.escape(caption), self.small)]))
        self.markdown += [f'![{caption}](figures/{stem}.png)', '']
        uri = 'data:image/png;base64,'+base64.b64encode(path.read_bytes()).decode()
        self.html += [f'<figure><img src="{uri}" alt="{html.escape(caption)}"><figcaption>{html.escape(caption)}</figcaption></figure>']

    def reference(self, number, text, url):
        self.flow.append(Paragraph(f'[{number}] {html.escape(text)} <link href="{html.escape(url)}" color="#24594e">原文</link>', self.small))
        self.markdown += [f'[{number}] {text} [原文]({url})', '']
        self.html += [f'<p class="reference">[{number}] {html.escape(text)} <a href="{html.escape(url)}">原文</a></p>']

    def save(self):
        self.pdf_path.parent.mkdir(parents=True,exist_ok=True)
        self.output_dir.mkdir(parents=True,exist_ok=True)
        def decorate(canvas, doc):
            canvas.saveState()
            canvas.setFont('ReportJP',7.5)
            canvas.setFillColor(colors.HexColor('#65706b'))
            canvas.drawString(44,A4[1]-28,self.header)
            canvas.drawRightString(A4[0]-44,25,str(doc.page))
            canvas.setStrokeColor(colors.HexColor('#d5ded9'))
            canvas.line(44,38,A4[0]-44,38)
            canvas.restoreState()
        SimpleDocTemplate(str(self.pdf_path),pagesize=A4,leftMargin=44,rightMargin=44,topMargin=53,bottomMargin=51,
                          title=self.title,author='Peter Lab',subject=self.subject).build(self.flow,onFirstPage=decorate,onLaterPages=decorate)
        (self.output_dir/'report.md').write_text('\n'.join(self.markdown))
        css='''body{font-family:"Hiragino Sans","Noto Sans JP",sans-serif;color:#24332c;background:#f5f7f4;line-height:1.9;margin:0}main{max-width:960px;margin:30px auto;background:white;padding:45px 55px}h1{font-size:28px;line-height:1.5}h2{margin-top:64px;padding-top:24px;border-top:1px solid #cad8ce;font-size:23px}h3{font-size:18px;color:#24594e;margin-top:30px}p{margin:15px 0}table{border-collapse:collapse;width:100%;font-size:13px;margin:22px 0}td,th{padding:9px;border-bottom:1px solid #d7ded8;text-align:left}th{background:#e8efeb}figure{margin:28px 0}img{width:100%}figcaption,.reference{font-size:12px;color:#526258}a{color:#24594e}@media(max-width:700px){main{margin:0;padding:22px}table{font-size:10px}td,th{padding:5px}}@media print{body{background:white}main{margin:0;padding:0}h2{break-before:page}figure,table{break-inside:avoid}}'''
        css += '''.equation{display:flex;align-items:center;gap:20px;padding:20px 12px;margin:18px 0;background:#f7f9f7;border-left:2px solid #d4e1d9;overflow-x:auto;font-size:20px;break-inside:avoid}.equation img{flex:none;max-width:none;margin:auto}.equation span{font-size:12px;color:#65706b;flex:none}.math-inline{width:auto;max-width:none} @media print{.page-break{break-before:page}.equation{background:white}}'''
        (self.output_dir/'report.html').write_text(f'<!doctype html><html lang="ja"><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>{html.escape(self.title)}</title><style>{css}</style><main>'+''.join(self.html).replace('<section>','')+'</main></html>')
        return self.pdf_path
