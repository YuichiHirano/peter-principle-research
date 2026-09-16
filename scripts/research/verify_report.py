"""Read-only checks of the mathematical examples, report assets and unchanged data."""
import base64
import hashlib
from html.parser import HTMLParser
import json
import xml.etree.ElementTree as ET

import numpy as np
import pandas as pd
from pypdf import PdfReader
from scipy import integrate, stats

from render_report import MATH_PARSER, FontProperties, OUT, PDF, ROOT


class Assets(HTMLParser):
    def __init__(self):
        super().__init__()
        self.images = []
        self.equations = []

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        assert tag not in {'script', 'iframe'}, 'Report must be self-contained'
        if tag == 'img':
            assert attrs.get('alt'), 'Each math/chart image needs alternative text'
            assert attrs['src'].startswith('data:image/'), 'External image dependency'
            self.images.append(attrs)
        if tag == 'div' and attrs.get('class') == 'equation':
            self.equations.append(attrs['id'])


def verify():
    # Existing results must still refer to the original experiment and model.
    manifest = json.loads((OUT / 'manifest.json').read_text())
    completion = json.loads((OUT / 'completion.json').read_text())
    assert hashlib.sha256((OUT / 'raw.jsonl.gz').read_bytes()).hexdigest() == completion['rawSha256']
    for filename, expected in manifest['sourceHashes'].items():
        assert hashlib.sha256((ROOT / filename).read_bytes()).hexdigest() == expected, filename

    # Check the selection example against numerical integration of its definition.
    q = stats.norm.ppf(.8)
    conditional_mean = integrate.quad(lambda z: z * stats.norm.pdf(z), q, np.inf,
                                     epsabs=1e-12, epsrel=1e-12)[0] / .2
    np.testing.assert_allclose(conditional_mean, stats.norm.pdf(q) / stats.norm.sf(q), rtol=1e-12)
    assert round(q, 3) == .842 and round(conditional_mean, 3) == 1.400
    assert round(.5 * conditional_mean, 3) == .700
    assert round(.5 * conditional_mean / np.sqrt(2), 3) == .495
    np.testing.assert_allclose(.8 * .95 * .97, .7372)
    np.testing.assert_allclose(.84 + .64 * .25, 1.)

    net = pd.read_csv(OUT / 'net-contrasts.csv')
    assert len(net) == 351
    np.testing.assert_allclose(net.mcse, net.sd / np.sqrt(net.n))
    # The stated step-down stopping rule and saved adjusted p-values must agree.
    ordered = net.sort_values('p_raw')
    rejected = []
    for rank, row in enumerate(ordered.itertuples(), start=1):
        if row.p_raw > .05 / (len(net) - rank + 1):
            break
        rejected.append(row.Index)
    assert set(rejected) == set(net.index[net.p_holm <= .05])
    assert len(rejected) == 285
    for row in net.itertuples():
        # Independent SciPy implementation of the Wilson score interval.
        interval = stats.binomtest(int(row.wins), int(row.n)).proportion_ci(method='wilson')
        np.testing.assert_allclose([row.winLow, row.winHigh], [interval.low, interval.high], atol=1e-12)
    assert round(100 * stats.binomtest(256, 256).proportion_ci(method='wilson').low, 2) == 98.52

    equations = json.loads((OUT / 'equations.json').read_text())
    markdown = (OUT / 'report.md').read_text()
    theory = (OUT / 'theory.md').read_text()
    for number, eq in enumerate(equations, 1):
        assert eq['number'] == number and eq['description']
        source = eq['latex'] + rf' \tag{{{number}}}'
        assert markdown.count(source) == theory.count(source) == 1
        layout = MATH_PARSER.parse(f"${eq['latex']}$", dpi=72,
                                  prop=FontProperties(size=14, math_fontfamily='stix'))
        assert layout.width <= 459 and layout.height > 0
        for font, size, codepoint, glyph_index, x, y in layout.glyphs:
            # Native PDF fonts must select exactly the glyph MathText laid out.
            assert glyph_index != 0 and font.get_char_index(codepoint) == glyph_index

    html = Assets()
    html.feed((OUT / 'report.html').read_text())
    assert html.equations == [f'eq-{i}' for i in range(1, len(equations) + 1)]
    for asset in html.images:
        if asset['src'].startswith('data:image/svg+xml;base64,'):
            svg = ET.fromstring(base64.b64decode(asset['src'].split(',', 1)[1]))
            assert svg.tag.endswith('svg') and svg.attrib.get('viewBox')
            for element in svg.iter():
                assert not element.tag.endswith('script')
                href = element.attrib.get('{http://www.w3.org/1999/xlink}href', '')
                assert not href or href.startswith('#')

    pdf = PdfReader(PDF)
    texts = [page.extract_text() for page in pdf.pages]
    assert all(len(text) > 100 for text in texts), 'Empty or nearly empty PDF page'
    assert all('\ufffc' not in text and '\ufffd' not in text for text in texts)
    assert 'Holm補正' in ''.join(texts) and 'Wilson' in ''.join(texts)
    print(f'OK: {len(equations)} equations, {len(pdf.pages)} PDF pages, '
          f'{len(html.images)} embedded images, 351 contrasts, unchanged raw data and model sources')


if __name__ == '__main__':
    verify()
