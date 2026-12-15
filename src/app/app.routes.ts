import { Routes } from '@angular/router';
import { PlaceholderPageComponent } from './pages/placeholder/placeholder-page.component';
import { LayoutComponent } from '../shared/layout/layout.component';
import { LoginPageComponent } from '../shared/login/login.component';
import { ForgotPasswordComponent } from '../shared/forgot-password/forgot-password.component';
import { authGuard } from '../shared/security/auth.guard';
import { headquartersGuard } from '../shared/security/headquarters.guard';
import { pageAccessGuard } from '../shared/security/page-access.guard';
import { ErrorPageComponent } from '../shared/error/error-page.component';

export const routes: Routes = [
  {
    path: 'login',
    component: LoginPageComponent,
    data: { title: '登入' },
  },
  {
    path: 'forgot-password',
    component: ForgotPasswordComponent,
    data: { title: '忘記密碼' },
  },
  {
    path: '',
    component: LayoutComponent,
    canActivate: [authGuard],
    // 直接輸入網址時，套用與側欄選單相同之頁面存取規則（FR-1.3）
    canActivateChild: [authGuard, pageAccessGuard],
    children: [
      {
        path: '',
        loadComponent: () =>
          import('./pages/home/home-page.component').then((m) => m.HomePageComponent),
        data: { title: '首頁' },
      },

      {
        path: 'assistants',
        loadComponent: () =>
          import('./pages/assistant/assistant-query/assistant-query-page.component').then(
            (m) => m.AssistantQueryPageComponent,
          ),
        data: { title: '助理查詢' },
      },
      {
        path: 'assistants/new',
        loadComponent: () =>
          import('./pages/assistant/assistant-form/assistant-form-page.component').then(
            (m) => m.AssistantFormPageComponent,
          ),
        data: { title: '新增助理', mode: 'create' },
      },
      {
        path: 'assistants/:id',
        loadComponent: () =>
          import('./pages/assistant/assistant-form/assistant-form-page.component').then(
            (m) => m.AssistantFormPageComponent,
          ),
        data: { title: '查看助理', mode: 'view' },
      },
      {
        path: 'assistants/:id/edit',
        loadComponent: () =>
          import('./pages/assistant/assistant-form/assistant-form-page.component').then(
            (m) => m.AssistantFormPageComponent,
          ),
        data: { title: '修改助理', mode: 'edit' },
      },

      {
        path: 'teachers',
        loadComponent: () =>
          import('./pages/teacher/teacher-query/teacher-query-page.component').then(
            (m) => m.TeacherQueryPageComponent,
          ),
        data: { title: '老師查詢' },
      },
      {
        path: 'teachers/new',
        loadComponent: () =>
          import('./pages/teacher/teacher-form/teacher-form-page.component').then(
            (m) => m.TeacherFormPageComponent,
          ),
        data: { title: '新增老師', mode: 'create' },
      },
      {
        path: 'teachers/:id',
        loadComponent: () =>
          import('./pages/teacher/teacher-form/teacher-form-page.component').then(
            (m) => m.TeacherFormPageComponent,
          ),
        data: { title: '查看老師', mode: 'view' },
      },
      {
        path: 'teachers/:id/edit',
        loadComponent: () =>
          import('./pages/teacher/teacher-form/teacher-form-page.component').then(
            (m) => m.TeacherFormPageComponent,
          ),
        data: { title: '修改老師', mode: 'edit' },
      },
      {
        path: 'teachers/:id/teaching-records',
        component: PlaceholderPageComponent,
        data: { title: '授課紀錄' },
      },
      {
        path: 'teachers/:id/wage',
        loadComponent: () =>
          import('./pages/teacher/teacher-wage/teacher-wage-page.component').then(
            (m) => m.TeacherWagePageComponent,
          ),
        data: { title: '單堂時薪試算' },
      },
      {
        path: 'department-notifications',
        loadComponent: () =>
          import('./pages/dashboard/department-notification-inbox/department-notification-inbox-page.component').then(
            (m) => m.DepartmentNotificationInboxPageComponent,
          ),
        data: { title: '分部繳費通知' },
      },
      {
        path: 'raise-rules',
        loadComponent: () =>
          import('./pages/raise-rule/raise-rule-query/raise-rule-query-page.component').then(
            (m) => m.RaiseRuleQueryPageComponent,
          ),
        data: { title: '加薪規則查詢' },
      },
      {
        path: 'raise-rules/new',
        loadComponent: () =>
          import('./pages/raise-rule/raise-rule-form/raise-rule-form-page.component').then(
            (m) => m.RaiseRuleFormPageComponent,
          ),
        data: { title: '新增加薪規則', mode: 'create' },
      },
      {
        path: 'raise-rules/:id',
        loadComponent: () =>
          import('./pages/raise-rule/raise-rule-form/raise-rule-form-page.component').then(
            (m) => m.RaiseRuleFormPageComponent,
          ),
        data: { title: '查看加薪規則', mode: 'view' },
      },
      {
        path: 'raise-rules/:id/edit',
        loadComponent: () =>
          import('./pages/raise-rule/raise-rule-form/raise-rule-form-page.component').then(
            (m) => m.RaiseRuleFormPageComponent,
          ),
        data: { title: '修改加薪規則', mode: 'edit' },
      },
      {
        path: 'tuition-drafts',
        loadComponent: () =>
          import('./pages/tuition-draft/tuition-draft-query/tuition-draft-query-page.component').then(
            (m) => m.TuitionDraftQueryPageComponent,
          ),
        data: { title: '學費工作底稿查詢' },
      },
      {
        path: 'tuition-drafts/new',
        loadComponent: () =>
          import('./pages/tuition-draft/tuition-draft-form/tuition-draft-form-page.component').then(
            (m) => m.TuitionDraftFormPageComponent,
          ),
        data: { title: '新增學費工作底稿版本', mode: 'create' },
      },
      {
        path: 'tuition-drafts/:id/edit',
        loadComponent: () =>
          import('./pages/tuition-draft/tuition-draft-form/tuition-draft-form-page.component').then(
            (m) => m.TuitionDraftFormPageComponent,
          ),
        data: { title: '修改學費工作底稿版本', mode: 'edit' },
      },
      {
        path: 'tuition-drafts/:id/content',
        loadComponent: () =>
          import('./pages/tuition-draft/tuition-draft-content/tuition-draft-content-page.component').then(
            (m) => m.TuitionDraftContentPageComponent,
          ),
        data: { title: '查看學費工作底稿' },
      },

      {
        path: 'students',
        loadComponent: () =>
          import('./pages/student/student-query/student-query-page.component').then(
            (m) => m.StudentQueryPageComponent,
          ),
        data: { title: '查詢學生' },
      },
      {
        path: 'students/new',
        loadComponent: () =>
          import('./pages/student/student-form/student-form-page.component').then(
            (m) => m.StudentFormPageComponent,
          ),
        data: { title: '新增學生', mode: 'create' },
      },
      {
        path: 'students/:id',
        loadComponent: () =>
          import('./pages/student/student-form/student-form-page.component').then(
            (m) => m.StudentFormPageComponent,
          ),
        data: { title: '查看學生', mode: 'view' },
      },
      {
        path: 'students/:id/edit',
        loadComponent: () =>
          import('./pages/student/student-form/student-form-page.component').then(
            (m) => m.StudentFormPageComponent,
          ),
        data: { title: '修改學生', mode: 'edit' },
      },
      {
        path: 'students/:id/bills',
        loadComponent: () =>
          import('./pages/student/student-bill-query/student-bill-query-page.component').then(
            (m) => m.StudentBillQueryPageComponent,
          ),
        data: { title: '學生繳費單' },
      },
      {
        path: 'students/:studentId/bills',
        loadComponent: () =>
          import('./pages/student/student-bill-query/student-bill-query-page.component').then(
            (m) => m.StudentBillQueryPageComponent,
          ),
        data: { title: '繳費單列表' },
      },
      {
        path: 'students/:studentId/bills/new',
        loadComponent: () =>
          import('./pages/student/student-bill-form/student-bill-form-page.component').then(
            (m) => m.StudentBillFormPageComponent,
          ),
        data: { title: '新增繳費單', mode: 'create' },
      },
      {
        path: 'students/:studentId/bills/:billId',
        loadComponent: () =>
          import('./pages/student/student-bill-form/student-bill-form-page.component').then(
            (m) => m.StudentBillFormPageComponent,
          ),
        data: { title: '查看繳費單', mode: 'view' },
      },
      {
        path: 'students/:studentId/bills/:billId/edit',
        loadComponent: () =>
          import('./pages/student/student-bill-form/student-bill-form-page.component').then(
            (m) => m.StudentBillFormPageComponent,
          ),
        data: { title: '修改繳費單', mode: 'edit' },
      },
      {
        path: 'students/:studentId/bills/new/history',
        loadComponent: () =>
          import('./pages/student/student-bill-history-import/student-bill-history-import-page.component').then(
            (m) => m.StudentBillHistoryImportPageComponent,
          ),
        data: { title: '匯入歷史繳費單' },
      },
      {
        path: 'students/:studentId/bills/new/from-history/:historyId/:version',
        loadComponent: () =>
          import('./pages/student/student-bill-form/student-bill-form-page.component').then(
            (m) => m.StudentBillFormPageComponent,
          ),
        data: { title: '新增繳費單', mode: 'create' },
      },
      {
        path: 'students/:id/schedules',
        loadComponent: () =>
          import('./pages/student/student-schedule-query/student-schedule-query-page.component').then(
            (m) => m.StudentScheduleQueryPageComponent,
          ),
        data: { title: '課表' },
      },
      {
        path: 'students/:id/schedules/new',
        loadComponent: () =>
          import('./pages/student/student-schedule-course-form/student-schedule-course-form-page.component').then(
            (m) => m.StudentScheduleCourseFormPageComponent,
          ),
        data: { title: '新增課程', mode: 'create' },
      },
      {
        path: 'students/:id/schedules/:scheduleId',
        loadComponent: () =>
          import('./pages/student/student-schedule-course-form/student-schedule-course-form-page.component').then(
            (m) => m.StudentScheduleCourseFormPageComponent,
          ),
        data: { title: '查看課程', mode: 'view' },
      },
      {
        path: 'students/:id/schedules/:scheduleId/edit',
        loadComponent: () =>
          import('./pages/student/student-schedule-course-form/student-schedule-course-form-page.component').then(
            (m) => m.StudentScheduleCourseFormPageComponent,
          ),
        data: { title: '修改課程', mode: 'edit' },
      },
      {
        path: 'students/:id/schedule-templates/new',
        loadComponent: () =>
          import('./pages/student/student-schedule-template-form/student-schedule-template-form-page.component').then(
            (m) => m.StudentScheduleTemplateFormPageComponent,
          ),
        data: { title: '新增課表模板' },
      },

      {
        path: 'schools',
        loadComponent: () =>
          import('./pages/school/school-query/school-query-page.component').then(
            (m) => m.SchoolQueryPageComponent,
          ),
        data: { title: '學校查詢' },
      },
      {
        path: 'schools/new',
        loadComponent: () =>
          import('./pages/school/school-form/school-form-page.component').then(
            (m) => m.SchoolFormPageComponent,
          ),
        data: { title: '新增學校', mode: 'create' },
      },
      {
        path: 'schools/:id',
        loadComponent: () =>
          import('./pages/school/school-form/school-form-page.component').then(
            (m) => m.SchoolFormPageComponent,
          ),
        data: { title: '查看學校', mode: 'view' },
      },
      {
        path: 'schools/:id/edit',
        loadComponent: () =>
          import('./pages/school/school-form/school-form-page.component').then(
            (m) => m.SchoolFormPageComponent,
          ),
        data: { title: '修改學校', mode: 'edit' },
      },
      {
        path: 'subjects',
        loadComponent: () =>
          import('./pages/subject/subject-query/subject-query-page.component').then(
            (m) => m.SubjectQueryPageComponent,
          ),
        data: { title: '科目查詢' },
      },
      {
        path: 'subjects/new',
        loadComponent: () =>
          import('./pages/subject/subject-form/subject-form-page.component').then(
            (m) => m.SubjectFormPageComponent,
          ),
        data: { title: '新增科目', mode: 'create' },
      },
      {
        path: 'subjects/:id',
        loadComponent: () =>
          import('./pages/subject/subject-form/subject-form-page.component').then(
            (m) => m.SubjectFormPageComponent,
          ),
        data: { title: '查看科目', mode: 'view' },
      },
      {
        path: 'subjects/:id/edit',
        loadComponent: () =>
          import('./pages/subject/subject-form/subject-form-page.component').then(
            (m) => m.SubjectFormPageComponent,
          ),
        data: { title: '修改科目', mode: 'edit' },
      },
      {
        path: 'grades',
        loadComponent: () =>
          import('./pages/grade/grade-query/grade-query-page.component').then(
            (m) => m.GradeQueryPageComponent,
          ),
        data: { title: '年級查詢' },
      },
      {
        path: 'grades/new',
        loadComponent: () =>
          import('./pages/grade/grade-form/grade-form-page.component').then(
            (m) => m.GradeFormPageComponent,
          ),
        data: { title: '新增年級', mode: 'create' },
      },
      {
        path: 'grades/:id',
        loadComponent: () =>
          import('./pages/grade/grade-form/grade-form-page.component').then(
            (m) => m.GradeFormPageComponent,
          ),
        data: { title: '查看年級', mode: 'view' },
      },
      {
        path: 'grades/:id/edit',
        loadComponent: () =>
          import('./pages/grade/grade-form/grade-form-page.component').then(
            (m) => m.GradeFormPageComponent,
          ),
        data: { title: '修改年級', mode: 'edit' },
      },
      {
        path: 'departments',
        loadComponent: () =>
          import('./pages/department/department-query/department-query-page.component').then(
            (m) => m.DepartmentQueryPageComponent,
          ),
        data: { title: '分部查詢' },
      },
      {
        path: 'departments/new',
        loadComponent: () =>
          import('./pages/department/department-form/department-form-page.component').then(
            (m) => m.DepartmentFormPageComponent,
          ),
        data: { title: '新增分部', mode: 'create' },
      },
      {
        path: 'departments/:id',
        loadComponent: () =>
          import('./pages/department/department-form/department-form-page.component').then(
            (m) => m.DepartmentFormPageComponent,
          ),
        data: { title: '查看分部', mode: 'view' },
      },
      {
        path: 'departments/:id/edit',
        loadComponent: () =>
          import('./pages/department/department-form/department-form-page.component').then(
            (m) => m.DepartmentFormPageComponent,
          ),
        data: { title: '修改分部', mode: 'edit' },
      },
      {
        path: 'payment-dashboard',
        loadComponent: () =>
          import('./pages/dashboard/payment-dashboard/payment-dashboard-page.component').then(
            (m) => m.PaymentDashboardPageComponent,
          ),
        data: { title: '繳費儀表板' },
      },
      {
        path: 'semester-transfer',
        canActivate: [headquartersGuard],
        loadComponent: () =>
          import('./pages/semester-transfer/semester-transfer-page.component').then(
            (m) => m.SemesterTransferPageComponent,
          ),
        data: { title: '學年轉換設定' },
      },

      {
        path: 'course-templates',
        loadComponent: () =>
          import('./pages/course-template/course-template-query/course-template-query-page.component').then(
            (m) => m.CourseTemplateQueryPageComponent,
          ),
        data: { title: '課表模板查詢' },
      },
      {
        path: 'course-templates/new',
        loadComponent: () =>
          import('./pages/course-template/course-template-form/course-template-form-page.component').then(
            (m) => m.CourseTemplateFormPageComponent,
          ),
        data: { title: '新增課表模板', mode: 'create' },
      },
      {
        path: 'course-templates/:id/edit',
        loadComponent: () =>
          import('./pages/course-template/course-template-form/course-template-form-page.component').then(
            (m) => m.CourseTemplateFormPageComponent,
          ),
        data: { title: '修改課表模板', mode: 'edit' },
      },
      {
        path: 'course-templates/:id/schedule',
        loadComponent: () =>
          import('./pages/course-template/course-template-schedule/course-template-schedule-page.component').then(
            (m) => m.CourseTemplateSchedulePageComponent,
          ),
        data: { title: '課表模板預覽' },
      },

      {
        path: 'courses',
        loadComponent: () =>
          import('./pages/course/course-schedule-query/course-schedule-query-page.component').then(
            (m) => m.CourseScheduleQueryPageComponent,
          ),
        data: { title: '課程查詢' },
      },
      {
        path: 'courses/new',
        loadComponent: () =>
          import('./pages/course/course-schedule-course-form/course-schedule-course-form-page.component').then(
            (m) => m.CourseScheduleCourseFormPageComponent,
          ),
        data: { title: '新增課程', mode: 'create' },
      },
      {
        path: 'courses/:scheduleId',
        loadComponent: () =>
          import('./pages/course/course-schedule-course-form/course-schedule-course-form-page.component').then(
            (m) => m.CourseScheduleCourseFormPageComponent,
          ),
        data: { title: '查看課程', mode: 'view' },
      },
      {
        path: 'courses/:scheduleId/edit',
        loadComponent: () =>
          import('./pages/course/course-schedule-course-form/course-schedule-course-form-page.component').then(
            (m) => m.CourseScheduleCourseFormPageComponent,
          ),
        data: { title: '修改課程', mode: 'edit' },
      },

      {
        path: 'item-a',
        component: PlaceholderPageComponent,
        data: { title: 'Item A' },
      },
      {
        path: 'item-a-1',
        component: PlaceholderPageComponent,
        data: { title: 'Subitem A-1' },
      },
      {
        path: 'item-a-2',
        component: PlaceholderPageComponent,
        data: { title: 'Subitem A-2' },
      },
      {
        path: 'item-b',
        component: PlaceholderPageComponent,
        data: { title: 'Item B' },
      },
      {
        path: 'item-b-1',
        component: PlaceholderPageComponent,
        data: { title: 'Subitem B-1' },
      },
      {
        path: 'item-b-2',
        component: PlaceholderPageComponent,
        data: { title: 'Subitem B-2' },
      },
      {
        path: 'profile',
        component: PlaceholderPageComponent,
        data: { title: '身份設定' },
      },
    ],
  },
  {
    path: '**',
    component: ErrorPageComponent,
    data: { title: '找不到頁面' },
  },
];
