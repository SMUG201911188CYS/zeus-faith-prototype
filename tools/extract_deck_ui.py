"""Copy the deck's UI description tables (04 UI pages) and 진행 예시 > 플레이 순서 verbatim into data/runtime/deck_ui.js.
usage: python tools/extract_deck_ui.py <deck.pptx>"""
import json, pathlib, sys
from pptx import Presentation
ROOT = pathlib.Path(__file__).resolve().parent.parent
deck = pathlib.Path(sys.argv[1])
pages, demo = [], []
# 덱 1 ~ 4번 아래에 붙는 '볼 것'과, 덱에 없는 5 · 6번. 덱 문구를 바꿔도 여기는 그대로 남는다.
looks = ['처음 여는 보드는 모든 칸이 일반 등급', '모든 칸의 문양과 등급이 한 번에 바뀜',
         '길게 눌러 고정한 칸은 그대로 남고, 나머지 5칸만 바뀜', '신앙 포인트가 넘은 단계까지만 능력치가 적용됨']
extra = ['같은 영역을 한 번 더 ‘전파’\n성소 칸이 한 문양으로 이어져 재건되고, 이 보드 전용 능력치가 열림',
         '지역 목록에서 ‘전체 효과’ 확인\n모든 보드의 능력치가 합산되어 보임']
more = [['설명', 'UI 번호별 설명을 화면 위에 겹쳐 보기'], ['데이터', '목업이 쓰는 데이터 테이블 보기'], ['확률 정보', '문양 · 등급별 등장 확률 보기']]
for n, slide in enumerate(Presentation(deck).slides, 1):
    texts = [s for s in slide.shapes if s.has_text_frame and s.text_frame.text.strip()]
    head = next((s for s in texts if s.text_frame.text == '플레이 순서'), None)
    if head:
        # Each step: a number on the heading's left edge with its text just to the right on the same line.
        for s in texts:
            if s.left != head.left or not s.text_frame.text.isdigit(): continue
            body = min((t for t in texts if t.left > s.left and abs(t.top - s.top) < 200000), key=lambda t: t.left)
            demo.append({'no': int(s.text_frame.text), 'page': n, 'text': body.text_frame.text.replace('\v', '\n')})
    tables = [s.table for s in slide.shapes if s.has_table]
    if not tables or [c.text for c in tables[0].rows[0].cells] != ['번호', '이름', '설명']: continue
    title = next(s.text_frame.text for s in slide.shapes if s.has_text_frame and s.text_frame.text.endswith('인터페이스'))
    rows = [{'no': int(r.cells[0].text), 'name': r.cells[1].text, 'desc': r.cells[2].text.replace('\v', '\n')} for r in list(tables[0].rows)[1:]]
    pages.append({'page': n, 'title': title, 'rows': rows})
demo.sort(key=lambda d: d['no'])
assert [d['no'] for d in demo] == [1, 2, 3, 4], '플레이 순서 네 줄을 찾지 못함 — 단계가 바뀌었으면 src/tour.js의 tasks도 고칠 것'
for d, look in zip(demo, looks): d['text'] += '\n' + look
demo += [{'no': i, 'text': t} for i, t in enumerate(extra, 5)]
out = ROOT / 'data/runtime/deck_ui.js'
out.write_text('// tools/extract_deck_ui.py가 만든 UI 설명 표 · 플레이 순서. 직접 고치지 않음.\n'
               f'globalThis.FAITH_DECK_UI = {json.dumps({"deck": deck.name, "pages": pages, "demo": demo, "more": more}, ensure_ascii=False)};\n', encoding='utf-8')
print(deck.name, 'demo', len(demo), [(p['page'], len(p['rows'])) for p in pages])
