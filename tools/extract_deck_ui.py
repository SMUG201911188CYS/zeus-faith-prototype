"""Copy the deck's UI description tables (04 UI pages) and the 진행 예시 steps verbatim into data/runtime/deck_ui.js.
usage: python tools/extract_deck_ui.py <deck.pptx>"""
import json, pathlib, sys
from pptx import Presentation
ROOT = pathlib.Path(__file__).resolve().parent.parent
deck = pathlib.Path(sys.argv[1])
pages, demo, more = [], [], []
for n, slide in enumerate(Presentation(deck).slides, 1):
    texts = [s for s in slide.shapes if s.has_text_frame and s.text_frame.text.strip()]
    numbers = [s for s in texts if s.text_frame.text.strip() in '123456' and s.top > 914400]
    if any(s.text_frame.text == '진행 예시' for s in texts) and len(numbers) == 6:
        # Each step: a number box with its text box just to the right on the same line.
        for s in numbers:
            body = min((t for t in texts if t not in numbers and t.left > s.left and abs(t.top - s.top) < 300000), key=lambda t: t.left)
            demo.append({'no': int(s.text_frame.text), 'page': n, 'text': body.text_frame.text.replace('\v', '\n')})
        # 「더 보면 좋은 것」: one line per place, "이름: 볼 것".
        more = [p.text.split(': ', 1) for s in texts if s.name == '더 보면 좋은 것' for p in s.text_frame.paragraphs]
    tables = [s.table for s in slide.shapes if s.has_table]
    if not tables or [c.text for c in tables[0].rows[0].cells] != ['번호', '이름', '설명']: continue
    title = next(s.text_frame.text for s in slide.shapes if s.has_text_frame and s.text_frame.text.endswith('인터페이스'))
    rows = [{'no': int(r.cells[0].text), 'name': r.cells[1].text, 'desc': r.cells[2].text.replace('\v', '\n')} for r in list(tables[0].rows)[1:]]
    pages.append({'page': n, 'title': title, 'rows': rows})
out = ROOT / 'data/runtime/deck_ui.js'
out.write_text('// tools/extract_deck_ui.py가 덱에서 그대로 옮긴 UI 설명 표 · 진행 예시. 직접 고치지 않음.\n'
               f'globalThis.FAITH_DECK_UI = {json.dumps({"deck": deck.name, "pages": pages, "demo": sorted(demo, key=lambda d: d["no"]), "more": more}, ensure_ascii=False)};\n', encoding='utf-8')
assert len(demo) == 6 and len(more) == 3, '진행 예시 글을 찾지 못함'
print(deck.name, 'demo', len(demo), [(p['page'], len(p['rows'])) for p in pages])
