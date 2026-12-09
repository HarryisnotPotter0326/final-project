"""產生 F 第 3.2 節的單行箭頭流程及逐步驗證表。"""

from pathlib import Path
import re
import sys
from unicodedata import east_asian_width
from xml.sax.saxutils import escape


HEADERS = ('階段', '角色', '步驟', '詳細操作', '驗證重點')
WIDTHS = (84, 96, 82, 244, 254)
FONT = '標楷體, DFKai-SB, Kaiti TC, serif'
BODY_SIZE = 18
LINE_HEIGHT = 21
ROW_PADDING = 8
WIDTH = sum(WIDTHS)

SCENARIOS = {
    'F01_e2e_s1_flow': (
        ('總部登入', '建立營運主檔', '時薪試算', '驗證帳號鎖定', '登出'),
        (
            ('登入', '總部', 'S1-01', '帳號與密碼留空後點選登入。', '提示輸入帳密，未送出登入請求。'),
            ('登入', '總部', 'S1-02', '輸入總部帳號與錯誤密碼。', '密碼遮蔽，回 401 並留在登入頁。'),
            ('登入', '總部', 'S1-03', '輸入正確密碼並登入。', '進入總部首頁，可查看系統設定。'),
            ('首頁', '總部', 'S1-04', '查看本月統計與 12 個月趨勢。', '四張卡片及本月趨勢提示與 API 一致。'),
            ('主檔', '總部', 'S1-05', '新增分部 A、分部 B，上層選總部。', '兩分部均可查得，直屬上層為總部。'),
            ('主檔', '總部', 'S1-06', '新增即日生效學費版本，更新國一個別指導週一回單價。', '畫面及 API 的單價均為 2,600 元。'),
            ('主檔', '總部', 'S1-07', '新增學校、科目及年級，再送出重複的升級排序。', '主檔可查得，重複排序回 400。'),
            ('薪資', '總部', 'S1-08', '新增今日到職的老師。', '老師列表及 API 均可查得。'),
            ('薪資', '總部', 'S1-09', '為新老師新增國文加薪 137 元。', '列表及 API 查得同一老師的規則。'),
            ('薪資', '總部', 'S1-10', '選老師、國文與一位學生試算時薪，另測「兼職」。', '基本費 240 加 137 等於 377。兼職不合法，回 400。'),
            ('帳號', '總部', 'S1-11', '新增分部 A、B 行政帳號及鎖定測試帳號。', '三個帳號均可登入，分部與角色正確。'),
            ('帳號', '總部 →\n測試帳號', 'S1-12', '總部登出，測試帳號連錯 5 次，再輸入正確密碼。', '前五次與第六次均回 401，仍留在登入頁。'),
            ('登出', '總部', 'S1-13', '總部重新登入後登出，再開啟學生頁。', '學生頁導回登入，舊更新憑證回 401。'),
        ),
    ),
    'F02_e2e_s2_flow': (
        ('學生建檔', '開單收款', '排課點名', '通知與權限', '學年轉換'),
        (
            ('交接', '分部 A', 'S2-01', '用情境一建立的分部 A 帳號登入。', '可見分部待辦統計，選單無系統設定。'),
            ('建檔', '分部 A', 'S2-02', '新增國一學生，帶入情境一的學校。', '學生屬分部 A，沿用情境一的學費版本。'),
            ('建檔', '分部 A', 'S2-03', '依姓名搜尋第 1 頁以外的學生。', '錄影時略過。DEF-06 修正後，同一查詢情境於 E2E-02 通過。'),
            ('繳費', '分部 A', 'S2-04', '試算並開立國文一對一、週一回的 2 堂繳費單。', '學費 1,300 元、補充費 100 元，未繳費且可用時數為 0。'),
            ('繳費', '分部 A', 'S2-05', '將該繳費單改成「已繳費」並儲存。', '狀態更新，剩餘時數從 0 增為 3。'),
            ('排課', '分部 A', 'S2-06', '排 08:00 的 1.5 小時課，再嘗試排 2 小時。', '第一堂建立成功，第二次因額度不足回 400。'),
            ('排課', '分部 A', 'S2-07', '新增課表模板，勾第 1 週建立一堂 18:30 國文課。', '第 1 週標為已建立，額度用完後學生不再出現在排課選單。'),
            ('排課', '分部 A', 'S2-08', '在學生課表切換到列表檢視。', '08:00 與 18:30 兩堂的日期、老師、起訖時間與 API 相符。'),
            ('點名', '分部 A', 'S2-09', '將 08:00 的課登錄為出席 1.5 小時。', '點名回 200，學生剩餘時數降為 1.5。'),
            ('通知', '分部 A', 'S2-10', '另開 4 堂的未繳費單，查詢繳費儀表板。', '總部尚未通知分部，家長通知按鈕停用。'),
            ('通知', '總部', 'S2-11', '查詢本月統計和未繳費單，確認通知分部。', '首頁統計與 API 一致，分部通知成功。'),
            ('通知', '分部 A', 'S2-12', '從收件匣確認通知，再複製家長訊息。', '家長訊息含 4 堂，分部與家長皆標為已通知。'),
            ('權限', '分部 A', 'S2-13', '直接開啟學年轉換、助理及分部頁面。', '轉換頁導回首頁，助理及分部資料請求回 403。'),
            ('權限', '分部 B', 'S2-14', '登入並嘗試讀取分部 A 的同一位學生。', '列表無該生，直接查詢回 403。'),
            ('權限', '總部', 'S2-15', '用總部帳號查詢同一位學生作對照。', '回 200 且顯示學生姓名。'),
            ('轉換', '總部', 'S2-16', '在學年轉換頁確認本年度轉換。', '轉換成功，按鈕停用並顯示本年度已執行。'),
            ('轉換', '分部 A', 'S2-17', '重新開啟該學生的資料。', '畫面及 API 均顯示從國一升為國二。'),
            ('轉換', '總部', 'S2-18', '直接呼叫執行 API 再次嘗試轉換。', '回 400，本年度只能成功執行一次。'),
        ),
    ),
}


def wrap(value, width):
    lines = []
    for paragraph in value.splitlines():
        line = ''
        used = 0
        for token in re.findall(r'[A-Za-z0-9][A-Za-z0-9,.%:/-]*|.', paragraph):
            size = sum(BODY_SIZE * (1 if east_asian_width(char) in 'FWA' else 0.59)
                       for char in token)
            if line and used + size > width:
                if token in '，。、；：）':
                    lines.append(line.rstrip() + token)
                    line = ''
                    used = 0
                    continue
                lines.append(line.rstrip())
                line = ''
                used = 0
            line += token
            used += size
        if line:
            lines.append(line.rstrip())
    return lines


def render(filename, flow, rows, output):
    svg = []

    def text(x, y, label, size=BODY_SIZE, anchor='start'):
        svg.append(
            f'<text x="{x:g}" y="{y:g}" font-size="{size}" text-anchor="{anchor}">'
            f'{escape(label)}</text>'
        )

    text(0, 22, '執行腳本流程圖：', 22)
    text(0, 56, ' -> '.join(flow), 22)

    y = 74
    for row in (HEADERS, *rows):
        lines = [
            value.splitlines() if index == 2 else wrap(value, width - 23)
            for index, (value, width) in enumerate(zip(row, WIDTHS))
        ]
        height = max(len(cell) for cell in lines) * LINE_HEIGHT + ROW_PADDING
        x = 0
        for index, (cell, width) in enumerate(zip(lines, WIDTHS)):
            svg.append(
                f'<rect x="{x + 1}" y="{y + 1}" width="{width - 3}" height="{height - 3}" '
                f'fill="white" stroke="black" stroke-width="1"/>'
            )
            centered = row == HEADERS or index < 3
            baseline = y + (height - len(cell) * LINE_HEIGHT) / 2 + BODY_SIZE
            for offset, line in enumerate(cell):
                text(x + width / 2 if centered else x + 8, baseline + offset * LINE_HEIGHT,
                     line, anchor='middle' if centered else 'start')
            x += width
        y += height

    header = (
        f'<svg xmlns="http://www.w3.org/2000/svg" width="{WIDTH}" height="{y}" '
        f'viewBox="0 0 {WIDTH} {y}" font-family="{FONT}" fill="black">'
    )
    (output / f'{filename}.svg').write_text('\n'.join([header, *svg, '</svg>']) + '\n', encoding='utf-8')


def main(output):
    output.mkdir(parents=True, exist_ok=True)
    for filename, (flow, rows) in SCENARIOS.items():
        render(filename, flow, rows, output)


if __name__ == '__main__':
    main(Path(sys.argv[1]))
