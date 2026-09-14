"""Produce the same report in PDF, Markdown and self-contained HTML (images embedded)."""
import base64
import html
import os
from pathlib import Path

from reportlab.lib import colors
from reportlab.lib.enums import TA_LEFT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, PageBreak, Image, Table, TableStyle, KeepTogether
from PIL import Image as PILImage

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'research/peter-lab-2026-09'
PDF = ROOT / 'output/pdf/peter-lab-research-2026-09.pdf'


class Report:
    def __init__(self, title):
        font = os.environ.get('PETER_REPORT_FONT', '/System/Library/Fonts/Supplemental/Arial Unicode.ttf')
        if not Path(font).exists():
            raise RuntimeError('Set PETER_REPORT_FONT to a Japanese TrueType font file')
        pdfmetrics.registerFont(TTFont('ReportJP', font))
        self.body = ParagraphStyle('Body', fontName='ReportJP', fontSize=9.6, leading=16.1, spaceAfter=9,
                                   wordWrap='CJK', textColor=colors.HexColor('#222c30'), alignment=TA_LEFT)
        self.h1 = ParagraphStyle('H1', parent=self.body, fontSize=18, leading=26, spaceAfter=17)
        self.h2 = ParagraphStyle('H2', parent=self.body, fontSize=12.4, leading=19, spaceBefore=7, spaceAfter=10,
                                 textColor=colors.HexColor('#24594e'), keepWithNext=True)
        self.small = ParagraphStyle('Small', parent=self.body, fontSize=8, leading=12, spaceAfter=10)
        self.cell = ParagraphStyle('Cell', parent=self.body, fontSize=8.1, leading=12.3, spaceAfter=0)
        self.width = A4[0]-88
        self.flow, self.markdown, self.html = [], [], []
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

    def p(self, text, small=False):
        self.flow.append(Paragraph(html.escape(text), self.small if small else self.body))
        self.markdown += [text, '']
        self.html += [f'<p>{html.escape(text)}</p>']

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
        path = OUT/'figures'/f'{stem}.png'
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
        PDF.parent.mkdir(parents=True,exist_ok=True)
        def decorate(canvas, doc):
            canvas.saveState()
            canvas.setFont('ReportJP',7.5)
            canvas.setFillColor(colors.HexColor('#65706b'))
            canvas.drawString(44,A4[1]-28,'Peter Lab | 計算モデル 1.0.0 | 技術研究レポート 2026-09-14')
            canvas.drawRightString(A4[0]-44,25,str(doc.page))
            canvas.setStrokeColor(colors.HexColor('#d5ded9'))
            canvas.line(44,38,A4[0]-44,38)
            canvas.restoreState()
        SimpleDocTemplate(str(PDF),pagesize=A4,leftMargin=44,rightMargin=44,topMargin=53,bottomMargin=51,
                          title=self.title,author='Peter Lab',subject='28,416 organization simulations; paired Monte Carlo analysis').build(self.flow,onFirstPage=decorate,onLaterPages=decorate)
        (OUT/'report.md').write_text('\n'.join(self.markdown))
        css='''body{font-family:"Hiragino Sans","Noto Sans JP",sans-serif;color:#24332c;background:#f5f7f4;line-height:1.9;margin:0}main{max-width:960px;margin:30px auto;background:white;padding:45px 55px}h1{font-size:28px;line-height:1.5}h2{margin-top:64px;padding-top:24px;border-top:1px solid #cad8ce;font-size:23px}h3{font-size:18px;color:#24594e;margin-top:30px}p{margin:15px 0}table{border-collapse:collapse;width:100%;font-size:13px;margin:22px 0}td,th{padding:9px;border-bottom:1px solid #d7ded8;text-align:left}th{background:#e8efeb}figure{margin:28px 0}img{width:100%}figcaption,.reference{font-size:12px;color:#526258}a{color:#24594e}@media(max-width:700px){main{margin:0;padding:22px}table{font-size:10px}td,th{padding:5px}}@media print{body{background:white}main{margin:0;padding:0}h2{break-before:page}figure,table{break-inside:avoid}}'''
        (OUT/'report.html').write_text(f'<!doctype html><html lang="ja"><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>{html.escape(self.title)}</title><style>{css}</style><main>'+''.join(self.html).replace('<section>','')+'</main></html>')
        return PDF
