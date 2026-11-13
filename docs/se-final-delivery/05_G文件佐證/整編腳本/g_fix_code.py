# 將 G 文件之程式碼節錄改為原始碼逐字內容（指定行號範圍，整段去除共同縮排），題注改標檔名
# 用法：python3 -I g_fix_code.py <專案根目錄> <g_content.txt>
import sys, re, glob, os, textwrap

ROOT, CONTENT = sys.argv[1], sys.argv[2]
J = 'FinalProject_backend/src/main/java/com/neo_morpheus/template_backend/'
# 依出現順序之節錄編號 → (檔案, 起行, 迄行)；未列者原本即逐字相符，只更新題注
RANGES = {
    3: (J + 'app/Student/StudentController.java', 42, 48),
    4: (J + 'app/Auth/AuthService.java', 139, 142),
    5: (J + 'common/Annotation/Permission/PermissionAspect.java', 32, 42),
    6: (J + 'common/Annotation/Dept/DeptScopeAspect.java', 25, 35),
    7: ('src/shared/security/auth.interceptor.ts', 22, 24),
    9: (J + 'app/Course/CourseService.java', 538, 545),
    10: (J + 'app/Course/CourseService.java', 589, 597),
    11: (J + 'app/Template/TemplateCourseGenerationService.java', 95, 99),
    12: (J + 'app/Bill/BillService.java', 2172, 2181),
    15: (J + 'app/Bill/BillDepartmentNotificationService.java', 44, 56),
    16: (J + 'app/HourlyWage/HourlyWageService.java', 97, 100),
    17: (J + 'app/Bill/BillAutoAddScheduler.java', 24, 35),
    18: (J + 'app/SemesterTransfer/SemesterTransferService.java', 231, 242),
    21: (J + 'app/Template/TemplateCourseGenerationService.java', 95, 99),
    22: (J + 'app/Grade/GradeService.java', 132, 136),
    23: ('src/app/pages/student/student-form/student-form-page.component.ts', 255, 292),
    25: (J + 'app/TutorDuty/TutorDutyService.java', 299, 302),
}
files = [p for p in glob.glob(os.path.join(ROOT, 'src/**/*.ts'), recursive=True) + glob.glob(os.path.join(ROOT, J, '**/*.java'), recursive=True) if not p.endswith('.spec.ts')]
norm = lambda s: re.sub(r'\s+', ' ', s).strip()
srcn = {p: norm(open(p, encoding='utf-8').read()) for p in files}

lines = open(CONTENT, encoding='utf-8').read().split('\n')
out, i, n = [], 0, 0
while i < len(lines):
    l = lines[i]
    if not l.startswith('CODE|'):
        out.append(l); i += 1; continue
    n += 1
    j = i + 1
    body = []
    while lines[j] != 'END':
        body.append(lines[j][2:]); j += 1
    if n in RANGES:
        rel, a, b = RANGES[n]
        src = open(os.path.join(ROOT, rel), encoding='utf-8').read().split('\n')[a - 1:b]
        body = textwrap.dedent('\n'.join(src)).split('\n')
        path = rel
    else:
        hit = [p for p, t in srcn.items() if norm(' '.join(body)) in t]
        assert hit, f'節錄 {n} 應為逐字相符但找不到'
        path = hit[0]
    out.append(f'CODE|{os.path.basename(path)} 原始碼節錄')
    out += ['C|' + x.rstrip() for x in body]
    out.append('END')
    i = j + 1
open(CONTENT, 'w', encoding='utf-8').write('\n'.join(out))
# 驗證：每段皆為原始碼逐字內容
blocks, cur = [], None
for l in out:
    if l.startswith('CODE|'): cur = []
    elif l.startswith('C|') and cur is not None: cur.append(l[2:])
    elif l == 'END' and cur is not None: blocks.append(cur); cur = None
ok = sum(1 for b in blocks if any(norm(' '.join(b)) in t for t in srcn.values()))
print(f'節錄 {len(blocks)} 段，與原始碼逐字相符 {ok} 段；最長行 {max(len(x) for b in blocks for x in b)} 字元')
