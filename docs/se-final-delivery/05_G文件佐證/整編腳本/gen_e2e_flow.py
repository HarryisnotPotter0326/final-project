# 2026-12-09：F 第 3 章兩個端對端情境之腳本流程圖（SVG），樣式比照 B04 泳道圖（gen_usecase_swimlane.py）。
# 步驟內容取自 docs/quality/test-results/補充結果-2026-12-09.md 之情境一、情境二步驟表與角色切換清單。
# 用法：python3 gen_e2e_flow.py <輸出資料夾>，再以 rsvg-convert -z 2 轉成 PNG（見 README）。
import pathlib
import sys

OUT = pathlib.Path(sys.argv[1])
OUT.mkdir(parents=True, exist_ok=True)

FONT = "Microsoft JhengHei UI"
FILL, STROKE, TERM, GREY, HAND = '#EAF1F8', '#2F3B4C', '#FFF2B3', '#6B7785', '#C8691C'
TITLE_H, HEAD_H, PH_W, RH, BH = 44, 38, 40, 66, 44


def render(name, title, legend, lanes, phases, nodes, flows, checks, notes, lane_w=220, bw=180):
    W = PH_W + lane_w * len(lanes)
    nrows = max(r for _, _, r, _, _ in nodes.values()) + 1
    H = TITLE_H + HEAD_H + RH * nrows
    svg = []
    add = svg.append

    def cx(col):
        return PH_W + lane_w * col + lane_w / 2

    def cy(row):
        return TITLE_H + HEAD_H + RH * row + RH / 2

    def text(x, y, t, size=13, weight='normal', anchor='middle', extra=''):
        lines = t.split('\n')
        lh = size * 1.3
        y0 = y - lh * (len(lines) - 1) / 2
        for j, ln in enumerate(lines):
            add(f'<text x="{x:.1f}" y="{y0 + j * lh:.1f}" font-family="{FONT}" font-size="{size}" '
                f'font-weight="{weight}" text-anchor="{anchor}" dominant-baseline="central" '
                f'fill="{STROKE}" {extra}>{ln}</text>')

    add(f'<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}">')
    add('<defs>'
        f'<marker id="ah" markerWidth="10" markerHeight="8" refX="9" refY="4" orient="auto"><path d="M0,0 L10,4 L0,8 z" fill="{STROKE}"/></marker>'
        f'<marker id="ho" markerWidth="10" markerHeight="8" refX="9" refY="4" orient="auto"><path d="M0,0 L10,4 L0,8 z" fill="{HAND}"/></marker>'
        '</defs>')
    add(f'<rect x="0" y="0" width="{W}" height="{H}" fill="#FFFFFF" stroke="{STROKE}" stroke-width="1.5"/>')
    add(f'<rect x="0" y="0" width="{W}" height="{TITLE_H}" fill="#D9E6F2" stroke="{STROKE}"/>')
    text(14, TITLE_H / 2, title, 16, 'bold', 'start')
    text(W - 14, TITLE_H / 2, legend, 11.5, 'normal', 'end')
    for i, ln in enumerate(lanes):
        x = PH_W + lane_w * i
        add(f'<rect x="{x}" y="{TITLE_H}" width="{lane_w}" height="{HEAD_H}" fill="#EAF1F8" stroke="{STROKE}"/>')
        text(x + lane_w / 2, TITLE_H + HEAD_H / 2, ln, 14, 'bold')
        add(f'<line x1="{x}" y1="{TITLE_H}" x2="{x}" y2="{H}" stroke="{STROKE}" stroke-width="1"/>')
    add(f'<rect x="0" y="{TITLE_H}" width="{PH_W}" height="{HEAD_H}" fill="#EAF1F8" stroke="{STROKE}"/>')
    for pname, r0, r1 in phases:
        y0 = TITLE_H + HEAD_H + RH * r0
        y1 = TITLE_H + HEAD_H + RH * (r1 + 1)
        add(f'<rect x="0" y="{y0}" width="{PH_W}" height="{y1 - y0}" fill="#F3F6FA" stroke="{STROKE}"/>')
        add(f'<line x1="0" y1="{y1}" x2="{W}" y2="{y1}" stroke="{STROKE}" stroke-width="1"/>')
        my = (y0 + y1) / 2
        add(f'<text x="{PH_W / 2}" y="{my}" font-family="{FONT}" font-size="13" font-weight="bold" '
            f'fill="{STROKE}" text-anchor="middle" dominant-baseline="central" '
            f'transform="rotate(-90 {PH_W / 2} {my})">{pname}</text>')

    def half_w(i):
        return 60 if nodes[i][0] == 'term' else bw / 2

    def half_h(i):
        return BH / 2 - 4 if nodes[i][0] == 'term' else BH / 2

    def line(pts, color=STROKE, marker='ah', width=1.3, label=None):
        d = 'M' + ' L'.join(f'{x:.1f},{y:.1f}' for x, y in pts)
        add(f'<path d="{d}" fill="none" stroke="{color}" stroke-width="{width}" marker-end="url(#{marker})"/>')
        if label:
            (x1, y1), (x2, _) = pts[1], pts[2]
            text((x1 + x2) / 2, y1 - 9, label, 10.5, 'bold', extra=f'style="fill:{color}"')

    # 主流程：同一泳道為直線；換泳道（角色交接）為折線，並以橘色標示
    for a, b in flows:
        _, ca, ra, _, _ = nodes[a]
        _, cb, rb, _, _ = nodes[b]
        x1, y1 = cx(ca), cy(ra) + half_h(a)
        x2, y2 = cx(cb), cy(rb) - half_h(b)
        if ca == cb:
            line([(x1, y1), (x2, y2)])
        else:
            crosses = any(ra <= e < rb for _, _, e in phases)
            ym = y1 + 9 if crosses else (y1 + y2) / 2
            hand = nodes[a][0] != 'term' and nodes[b][0] != 'term'
            line([(x1, y1), (x1, ym), (x2, ym), (x2, y2)],
                 HAND if hand else STROKE, 'ho' if hand else 'ah', 2.2 if hand else 1.3)

    # 驗證重點：與步驟同一列，以虛線連接
    for a, col, t in checks:
        _, ca, ra, _, _ = nodes[a]
        x, y = cx(col), cy(ra)
        add(f'<rect x="{x - bw / 2}" y="{y - BH / 2}" width="{bw}" height="{BH}" rx="10" fill="#FFFFFF" '
            f'stroke="{GREY}" stroke-width="1.2"/>')
        text(x, y, t, 12)
        if col > ca:
            x1, x2 = cx(ca) + half_w(a), x - bw / 2
        else:
            x1, x2 = cx(ca) - half_w(a), x + bw / 2
        add(f'<line x1="{x1}" y1="{y}" x2="{x2}" y2="{y}" stroke="{GREY}" stroke-width="1" stroke-dasharray="4,3"/>')

    for i, (k, c, r, t, tag) in nodes.items():
        x, y = cx(c), cy(r)
        if k == 'term':
            add(f'<rect x="{x - 60}" y="{y - BH / 2 + 4}" width="120" height="{BH - 8}" rx="18" fill="{TERM}" '
                f'stroke="{STROKE}" stroke-width="1.3"/>')
        else:
            dash = ' stroke-dasharray="5,4"' if k == 'skip' else ''
            fill = '#FFFFFF' if k == 'skip' else FILL
            add(f'<rect x="{x - bw / 2}" y="{y - BH / 2}" width="{bw}" height="{BH}" rx="4" fill="{fill}" '
                f'stroke="{STROKE}" stroke-width="1.3"{dash}/>')
        text(x, y, t, 13)
        if tag:
            tw = len(tag) * 6.6 + 12
            bx, by = x + bw / 2 + 6 - tw, y - BH / 2 - 13
            add(f'<rect x="{bx:.1f}" y="{by:.1f}" width="{tw:.1f}" height="17" rx="8" fill="#FFFFFF" '
                f'stroke="{STROKE}" stroke-width="1"/>')
            text(bx + tw / 2, by + 8.5, tag, 10.5, 'bold')

    # 註記（虛線橢圓），以虛線連到對應之步驟
    for col, row, t, target in notes:
        x, y = cx(col), cy(row)
        add(f'<ellipse cx="{x}" cy="{y}" rx="98" ry="27" fill="#FFFFFF" stroke="{GREY}" stroke-width="1.2" '
            f'stroke-dasharray="5,4"/>')
        n = len(t.split('\n'))
        text(x, y - 7.5 * n - 1, '註記', 10.5, 'bold')
        text(x, y + 7.5, t, 11.5)
        _, c, r, _, _ = nodes[target]
        x1, x2 = (x - 98, cx(c) + half_w(target)) if col > c else (x + 98, cx(c) - half_w(target))
        add(f'<line x1="{x1}" y1="{y}" x2="{x2}" y2="{cy(r)}" stroke="{GREY}" stroke-width="1" stroke-dasharray="4,3"/>')

    add('</svg>')
    (OUT / f'{name}.svg').write_text('\n'.join(svg), encoding='utf-8')


# ---------- 情境一：系統後台流程（單一角色：總部管理者） ----------
S1 = {
    's': ('term', 0, 0, '開始', None),
    '01': ('box', 0, 1, '帳號、密碼空白\n按「登入」', 'S1-01'),
    '02': ('box', 0, 2, '輸入錯誤密碼', 'S1-02'),
    '03': ('box', 0, 3, '輸入正確密碼登入', 'S1-03'),
    '04': ('box', 0, 4, '查看首頁本月統計', 'S1-04'),
    '05': ('box', 0, 5, '新增分部 A、分部 B', 'S1-05'),
    '06': ('box', 0, 6, '新增學費版本\n單價改為 2,600', 'S1-06'),
    '07': ('box', 0, 7, '新增學校、科目、年級\n再新增排序重複之年級', 'S1-07'),
    '08': ('box', 0, 8, '新增老師', 'S1-08'),
    '09': ('box', 0, 9, '新增加薪規則（+137）', 'S1-09'),
    '10': ('box', 0, 10, '時薪試算', 'S1-10'),
    '11': ('box', 0, 11, '建立分部 A、分部 B\n與鎖定測試之帳號', 'S1-11'),
    '12': ('box', 0, 12, '登出，以鎖定測試帳號\n連錯 5 次再輸入正確密碼', 'S1-12'),
    '13': ('box', 0, 13, '重新登入後登出', 'S1-13'),
    'e': ('term', 0, 14, '結束', None),
}
S1_FLOW = [('s', '01'), ('01', '02'), ('02', '03'), ('03', '04'), ('04', '05'), ('05', '06'), ('06', '07'),
           ('07', '08'), ('08', '09'), ('09', '10'), ('10', '11'), ('11', '12'), ('12', '13'), ('13', 'e')]
S1_CHECK = [
    ('01', 1, '不送出登入請求\n提示「請輸入帳號與密碼」'),
    ('02', 1, '回 401，留在登入頁'),
    ('03', 1, '進入總部版首頁'),
    ('04', 1, '四張卡片與趨勢圖\n＝/api/statistic'),
    ('05', 1, '上層分部＝總部'),
    ('06', 1, '生效日＝今天\nAPI 查得 2,600'),
    ('07', 1, '三個列表查得新資料\n排序重複回 400'),
    ('08', 1, '/api/teachers 查得'),
    ('09', 1, '/api/raise-rules 查得'),
    ('10', 1, '240 ＋ 137 ＝ 377\nformal＝兼職回 400'),
    ('11', 1, '3 個帳號皆可登入\n分部與角色正確'),
    ('12', 1, '前 5 次 401；第 6 次\n仍回 401「次數過多」'),
    ('13', 1, '登出 API 200\n舊 refresh token 401'),
]
S1_PHASE = [('登入', 0, 3), ('首頁', 4, 4), ('分部與學費', 5, 6), ('主檔', 7, 7), ('老師與薪資', 8, 10),
            ('帳號', 11, 12), ('登出', 13, 14)]
S1_NOTE = []
render('F01_e2e_s1_flow', '情境一：系統後台流程',
       '框右上角為步驟編號；白底框為驗證重點（畫面與後端）',
       ['總部管理者', '系統回應（驗證重點）'], S1_PHASE, S1, S1_FLOW, S1_CHECK, S1_NOTE,
       lane_w=270, bw=210)

# ---------- 情境二：完整系統交互（多角色：總部、分部 A、分部 B） ----------
A, SYS, HQ, B = 0, 1, 2, 3
S2 = {
    's': ('term', A, 0, '開始', None),
    '01': ('box', A, 1, '以情境一建立之\n分部 A 帳號登入', 'S2-01'),
    '02': ('box', A, 2, '新增國一學生', 'S2-02'),
    '03': ('skip', A, 3, '依姓名搜尋學生\n（略過，DEF-06）', 'S2-03'),
    '04': ('box', A, 4, '開立 2 堂之繳費單', 'S2-04'),
    '05': ('box', A, 5, '改為已繳費', 'S2-05'),
    '06': ('box', A, 6, '排 1.5 小時之課程\n再排 2 小時', 'S2-06'),
    '07': ('box', A, 7, '由課表模板產生 1 堂\n用完可排時數', 'S2-07'),
    '08': ('box', A, 8, '查看學生課表', 'S2-08'),
    '09': ('box', A, 9, '點名 1.5 小時', 'S2-09'),
    '10': ('box', A, 10, '再開 4 堂未繳費單\n查看「通知家長」', 'S2-10'),
    '11': ('box', HQ, 11, '查到這張繳費單\n→ 通知分部', 'S2-11'),
    '12': ('box', A, 12, '收件匣看到通知\n→ 通知家長', 'S2-12'),
    '13': ('box', A, 13, '輸入學年轉換、\n助理、分部之網址', 'S2-13'),
    '14': ('box', B, 14, '讀取分部 A 之學生', 'S2-14'),
    '15': ('box', HQ, 15, '讀取同一位學生\n（對照組）', 'S2-15'),
    '16': ('box', HQ, 16, '手動執行學年轉換', 'S2-16'),
    '17': ('box', A, 17, '查看學生資料', 'S2-17'),
    '18': ('box', HQ, 18, '再執行一次學年轉換', 'S2-18'),
    'e': ('term', HQ, 19, '結束', None),
}
S2_FLOW = [('s', '01'), ('01', '02'), ('02', '03'), ('03', '04'), ('04', '05'), ('05', '06'), ('06', '07'),
           ('07', '08'), ('08', '09'), ('09', '10'), ('10', '11'), ('11', '12'), ('12', '13'), ('13', '14'),
           ('14', '15'), ('15', '16'), ('16', '17'), ('17', '18'), ('18', 'e')]
S2_CHECK = [
    ('01', SYS, '分部版首頁\n選單沒有系統設定'),
    ('02', SYS, '屬於分部 A\n學費版本＝S1-06'),
    ('04', SYS, '學費 1,300、補充費 100\n狀態「未繳費」'),
    ('05', SYS, '剩餘時數 0 → 3'),
    ('06', SYS, '第一筆成功\n第二筆 400 額度不足'),
    ('07', SYS, '第 1 週已建立 1 堂\n學生選單不再列出'),
    ('08', SYS, '08:00、18:30 兩堂\n與課表 API 相符'),
    ('09', SYS, '剩餘時數 3 → 1.5'),
    ('10', SYS, '「通知家長」停用\n總部尚未通知分部'),
    ('11', SYS, '通知分部 API 200\nbranchNotified＝true'),
    ('12', SYS, '通知家長 API 200\nparentNotified＝true'),
    ('13', SYS, '導回首頁；\n助理、分部 API 403'),
    ('14', SYS, '列表沒有此學生\nAPI 403（403001）'),
    ('15', SYS, 'API 200，顯示姓名'),
    ('16', SYS, '轉換完成\n按鈕改為停用'),
    ('17', SYS, '年級：國一 → 國二'),
    ('18', SYS, '400「本年度已執行過」'),
]
S2_PHASE = [('交接', 0, 1), ('建檔', 2, 3), ('開單與收款', 4, 5), ('排課與點名', 6, 9),
            ('繳費通知', 10, 12), ('存取控制', 13, 15), ('學年轉換', 16, 19)]
S2_NOTE = [
    (B, 11, '總部通知分部後\n分部才能通知家長', '11'),
    (B, 16, '總部執行後\n分部才看得到升級', '16'),
]
render('F02_e2e_s2_flow', '情境二：完整系統交互',
       '框右上角為步驟編號；白底框為驗證重點；橘色箭頭為角色交接；虛線框為略過之步驟',
       ['分部 A 行政人員', '系統回應（驗證重點）', '總部管理者', '分部 B 行政人員'],
       S2_PHASE, S2, S2_FLOW, S2_CHECK, S2_NOTE, lane_w=230, bw=190)
print('written', sorted(p.name for p in OUT.iterdir() if p.name.startswith('F0')))
