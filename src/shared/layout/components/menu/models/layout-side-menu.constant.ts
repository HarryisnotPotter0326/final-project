import { LayoutSideMenuItem } from './layout-side-menu.model';

export const LAYOUT_SIDE_MENU_ITEMS: LayoutSideMenuItem[] = [
  {
    key: 'home',
    label: '首頁',
    icon: 'pi pi-home',
    accessKey: 'home',
    defaultExpanded: true,
    children: [{ label: '首頁', icon: 'pi pi-chart-line', route: '/', accessKey: 'home' }],
  },
  {
    key: 'party-maintenance',
    label: '主檔維護',
    icon: 'pi pi-building-columns',
    defaultExpanded: true,
    children: [
      { label: '助理查詢', icon: 'pi pi-user-plus', route: '/assistants', accessKey: 'assistants' },
      { label: '分部查詢', icon: 'pi pi-sitemap', route: '/departments', accessKey: 'departments' },
      { label: '學校查詢', icon: 'pi pi-building', route: '/schools', accessKey: 'schools' },
      { label: '科目查詢', icon: 'pi pi-book', route: '/subjects', accessKey: 'subjects' },
      { label: '年級查詢', icon: 'pi pi-sort-numeric-up', route: '/grades', accessKey: 'grades' },
      {
        label: '學費工作底稿查詢',
        icon: 'pi pi-file-edit',
        route: '/tuition-drafts',
        accessKey: 'tuitionDrafts',
      },
    ],
  },
  {
    key: 'teacher-management',
    label: '老師管理',
    icon: 'pi pi-user-edit',
    defaultExpanded: false,
    children: [
      { label: '老師查詢', icon: 'pi pi-users', route: '/teachers', accessKey: 'teachers' },
      {
        label: '加薪規則查詢',
        icon: 'pi pi-dollar',
        route: '/raise-rules',
        accessKey: 'raiseRules',
      },
    ],
  },
  {
    key: 'student-management',
    label: '學生管理',
    icon: 'pi pi-id-card',
    defaultExpanded: false,
    children: [
      { label: '學生查詢', icon: 'pi pi-address-book', route: '/students', accessKey: 'students' },
    ],
  },
  {
    key: 'course-management',
    label: '課程管理',
    icon: 'pi pi-calendar',
    defaultExpanded: false,
    children: [
      {
        label: '課表模板查詢',
        icon: 'pi pi-clone',
        route: '/course-templates',
        accessKey: 'courseTemplates',
      },
      { label: '課程查詢', icon: 'pi pi-calendar-clock', route: '/courses', accessKey: 'courses' },
    ],
  },
  {
    key: 'payment-dashboard',
    label: '通知與警訊',
    icon: 'pi pi-bell',
    defaultExpanded: false,
    children: [
      {
        label: '繳費狀況查詢',
        icon: 'pi pi-chart-bar',
        route: '/payment-dashboard',
        accessKey: 'paymentDashboard',
      },
      {
        label: '分部繳費通知',
        icon: 'pi pi-inbox',
        route: '/department-notifications',
        accessKey: 'paymentDashboard',
      },
    ],
  },
  {
    key: 'system-settings',
    label: '系統設定',
    icon: 'pi pi-cog',
    defaultExpanded: false,
    children: [
      {
        label: '學年轉換設定',
        icon: 'pi pi-sync',
        route: '/semester-transfer',
        accessKey: 'semesterTransfer',
        headquartersOnly: true,
      },
    ],
  },
];
