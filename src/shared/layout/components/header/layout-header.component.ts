import {
  AfterViewInit,
  Component,
  DestroyRef,
  ViewChild,
  computed,
  inject,
  signal,
  ChangeDetectionStrategy,
} from '@angular/core';
import { NavigationEnd, NavigationStart, Router, RouterModule } from '@angular/router';
import { Menu, MenuModule } from 'primeng/menu';
import { MenuItem } from 'primeng/api';
import { ToolbarModule } from 'primeng/toolbar';
import { filter } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { buildUserMenuItems } from './factories/layout-header.factory';
import { AuthSessionService } from '../../../security/auth-session.service';
import { AuthApiService } from '../../../security/auth-api.service';
import { FrontendAccessService } from '../../../security/frontend-access.service';

type BreadcrumbItem = {
  label: string;
  route?: string;
  isCurrent?: boolean;
};

const ROUTE_LABELS: Record<string, string> = {
  '': '首頁',
  assistants: '助理查詢',
  teachers: '老師查詢',
  students: '學生查詢',
  schools: '學校查詢',
  subjects: '科目查詢',
  grades: '年級查詢',
  departments: '分部查詢',
  'raise-rules': '加薪規則查詢',
  'tuition-drafts': '學費工作底稿查詢',
  'payment-dashboard': '繳費儀表板',
  'department-notifications': '分部繳費通知',
  'semester-transfer': '學年轉換設定',
  'course-templates': '課表模板查詢',
  courses: '課程查詢',
  profile: '身份設定',
  'item-a': '項目 A',
  'item-a-1': '子項目 A-1',
  'item-a-2': '子項目 A-2',
  'item-b': '項目 B',
  'item-b-1': '子項目 B-1',
  'item-b-2': '子項目 B-2',
};

@Component({
  selector: 'app-layout-header',
  standalone: true,
  imports: [MenuModule, RouterModule, ToolbarModule],
  templateUrl: './layout-header.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './layout-header.component.scss',
})
export class LayoutHeaderComponent implements AfterViewInit {
  private readonly destroyRef = inject(DestroyRef);
  private readonly router = inject(Router);
  private readonly authSession = inject(AuthSessionService);
  private readonly authApi = inject(AuthApiService);
  private readonly frontendAccess = inject(FrontendAccessService);

  @ViewChild('userMenu') private userMenu?: Menu;

  protected readonly userName = computed(() => this.authSession.getUserName() || 'Anonymous');
  /** 實際角色（例如「系統管理員」「分部行政人員」）；尚未載入時不顯示 */
  protected readonly userRole = computed(() => this.frontendAccess.roleName());
  protected readonly userInitial = computed(() => this.userName().trim().charAt(0) || 'A');
  protected readonly userMenuItems = computed<MenuItem[]>(() =>
    buildUserMenuItems(this.userName(), {
      onProfile: () => this.navigateToProfile(),
      onLogout: () => this.handleLogout(),
    }),
  );

  protected readonly breadcrumbs = signal<BreadcrumbItem[]>([]);

  constructor() {
    this.destroyRef.onDestroy(() => this.userMenu?.hide());

    this.router.events
      .pipe(
        filter((event) => event instanceof NavigationEnd),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(() => this.buildBreadcrumbs());

    this.buildBreadcrumbs();
  }

  ngAfterViewInit(): void {
    this.router.events
      .pipe(
        filter((event) => event instanceof NavigationStart),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(() => this.userMenu?.hide());
  }

  private buildBreadcrumbs(): void {
    const url = this.router.url.split('?')[0].split('#')[0];
    const segments = url.split('/').filter(Boolean);

    const items: BreadcrumbItem[] = [{ label: '中央補習班內部管理系統', route: '/assistants' }];

    if (segments.length === 0) {
      this.breadcrumbs.set([{ label: '中央補習班內部管理系統', isCurrent: true }]);
      return;
    }

    const section = segments[0];

    switch (section) {
      case 'assistants':
        items.push(...this.buildAssistantsBreadcrumbs(segments));
        break;
      case 'teachers':
        items.push(...this.buildTeachersBreadcrumbs(segments));
        break;
      case 'students':
        items.push(...this.buildStudentsBreadcrumbs(segments));
        break;
      case 'schools':
        items.push(...this.buildSchoolsBreadcrumbs(segments));
        break;
      case 'subjects':
        items.push(...this.buildSubjectsBreadcrumbs(segments));
        break;
      case 'grades':
        items.push(...this.buildGradesBreadcrumbs(segments));
        break;
      case 'departments':
        items.push(...this.buildDepartmentsBreadcrumbs(segments));
        break;
      case 'raise-rules':
        items.push(...this.buildRaiseRulesBreadcrumbs(segments));
        break;
      case 'tuition-drafts':
        items.push(...this.buildTuitionDraftsBreadcrumbs(segments));
        break;
      case 'payment-dashboard':
        items.push({ label: '繳費儀表板', route: '/payment-dashboard' });
        break;
      case 'department-notifications':
        items.push({ label: '分部繳費通知', route: '/department-notifications' });
        break;
      case 'semester-transfer':
        items.push({ label: '學年轉換設定', route: '/semester-transfer' });
        break;
      case 'course-templates':
        items.push(...this.buildCourseTemplatesBreadcrumbs(segments));
        break;
      case 'courses':
        items.push(...this.buildCoursesBreadcrumbs(segments));
        break;
      case 'profile':
        items.push({ label: '身份設定', route: '/profile' });
        break;
      default:
        items.push({ label: this.normalizeLabel(section), route: url });
        break;
    }

    this.breadcrumbs.set(
      items.map((item, index, arr) => ({
        ...item,
        isCurrent: index === arr.length - 1,
        route: index === arr.length - 1 ? undefined : item.route,
      })),
    );
  }

  private buildAssistantsBreadcrumbs(segments: string[]): BreadcrumbItem[] {
    const items: BreadcrumbItem[] = [{ label: '助理查詢', route: '/assistants' }];

    if (segments.length === 1) return items;
    if (segments[1] === 'new') {
      items.push({ label: '新增助理', route: '/assistants/new' });
      return items;
    }
    if (segments.length >= 3 && segments[2] === 'edit') {
      items.push({ label: '修改助理', route: `/assistants/${segments[1]}/edit` });
      return items;
    }

    items.push({ label: '查看助理', route: `/assistants/${segments[1]}` });
    return items;
  }

  private buildTeachersBreadcrumbs(segments: string[]): BreadcrumbItem[] {
    const items: BreadcrumbItem[] = [{ label: '老師查詢', route: '/teachers' }];

    if (segments.length === 1) return items;
    if (segments[1] === 'new') {
      items.push({ label: '新增老師', route: '/teachers/new' });
      return items;
    }
    if (segments.length >= 3 && segments[2] === 'edit') {
      items.push({ label: '修改老師', route: `/teachers/${segments[1]}/edit` });
      return items;
    }
    if (segments.length >= 3 && segments[2] === 'teaching-records') {
      items.push({ label: '查看老師', route: `/teachers/${segments[1]}` });
      items.push({ label: '授課紀錄', route: `/teachers/${segments[1]}/teaching-records` });
      return items;
    }
    if (segments.length >= 3 && segments[2] === 'wage') {
      items.push({ label: '查看老師', route: `/teachers/${segments[1]}` });
      items.push({ label: '單堂時薪試算', route: `/teachers/${segments[1]}/wage` });
      return items;
    }

    items.push({ label: '查看老師', route: `/teachers/${segments[1]}` });
    return items;
  }

  private buildStudentsBreadcrumbs(segments: string[]): BreadcrumbItem[] {
    const items: BreadcrumbItem[] = [{ label: '學生查詢', route: '/students' }];

    if (segments.length === 1) return items;
    if (segments[1] === 'new') {
      items.push({ label: '新增學生', route: '/students/new' });
      return items;
    }

    const studentId = segments[1];

    if (segments.length === 2) {
      items.push({ label: '查看學生', route: `/students/${studentId}` });
      return items;
    }

    if (segments[2] === 'edit') {
      items.push({ label: '修改學生', route: `/students/${studentId}/edit` });
      return items;
    }

    if (segments[2] === 'bills') {
      items.push({ label: '繳費單', route: `/students/${studentId}/bills` });

      if (segments.length === 3) return items;
      if (segments[3] === 'new') {
        items.push({ label: '新增繳費單', route: `/students/${studentId}/bills/new` });
        return items;
      }
      if (segments.length >= 5 && segments[4] === 'edit') {
        items.push({
          label: '修改繳費單',
          route: `/students/${studentId}/bills/${segments[3]}/edit`,
        });
        return items;
      }

      items.push({
        label: '查看繳費單',
        route: `/students/${studentId}/bills/${segments[3]}`,
      });
      return items;
    }

    if (segments[2] === 'schedules') {
      items.push({ label: '課表', route: `/students/${studentId}/schedules` });

      if (segments.length === 3) return items;
      if (segments[3] === 'new') {
        items.push({ label: '新增課程', route: `/students/${studentId}/schedules/new` });
        return items;
      }
      if (segments.length >= 5 && segments[4] === 'edit') {
        items.push({
          label: '修改課程',
          route: `/students/${studentId}/schedules/${segments[3]}/edit`,
        });
        return items;
      }

      items.push({
        label: '查看課程',
        route: `/students/${studentId}/schedules/${segments[3]}`,
      });
      return items;
    }

    if (segments[2] === 'schedule-templates' && segments[3] === 'new') {
      items.push({
        label: '新增課表模板',
        route: `/students/${studentId}/schedule-templates/new`,
      });
      return items;
    }

    return items;
  }

  private buildSchoolsBreadcrumbs(segments: string[]): BreadcrumbItem[] {
    const items: BreadcrumbItem[] = [{ label: '學校查詢', route: '/schools' }];

    if (segments.length === 1) return items;
    if (segments[1] === 'new') {
      items.push({ label: '新增學校', route: '/schools/new' });
      return items;
    }
    if (segments.length >= 3 && segments[2] === 'edit') {
      items.push({ label: '修改學校', route: `/schools/${segments[1]}/edit` });
      return items;
    }

    items.push({ label: '查看學校', route: `/schools/${segments[1]}` });
    return items;
  }

  private buildDepartmentsBreadcrumbs(segments: string[]): BreadcrumbItem[] {
    const items: BreadcrumbItem[] = [{ label: '分部查詢', route: '/departments' }];

    if (segments.length === 1) return items;
    if (segments[1] === 'new') {
      items.push({ label: '新增分部', route: '/departments/new' });
      return items;
    }
    if (segments.length >= 3 && segments[2] === 'edit') {
      items.push({ label: '修改分部', route: `/departments/${segments[1]}/edit` });
      return items;
    }

    items.push({ label: '查看分部', route: `/departments/${segments[1]}` });
    return items;
  }

  private buildSubjectsBreadcrumbs(segments: string[]): BreadcrumbItem[] {
    const items: BreadcrumbItem[] = [{ label: '科目查詢', route: '/subjects' }];

    if (segments.length === 1) return items;
    if (segments[1] === 'new') {
      items.push({ label: '新增科目', route: '/subjects/new' });
      return items;
    }
    if (segments.length >= 3 && segments[2] === 'edit') {
      items.push({ label: '修改科目', route: `/subjects/${segments[1]}/edit` });
      return items;
    }

    items.push({ label: '查看科目', route: `/subjects/${segments[1]}` });
    return items;
  }

  private buildGradesBreadcrumbs(segments: string[]): BreadcrumbItem[] {
    const items: BreadcrumbItem[] = [{ label: '年級查詢', route: '/grades' }];

    if (segments.length === 1) return items;
    if (segments[1] === 'new') {
      items.push({ label: '新增年級', route: '/grades/new' });
      return items;
    }
    if (segments.length >= 3 && segments[2] === 'edit') {
      items.push({ label: '修改年級', route: `/grades/${segments[1]}/edit` });
      return items;
    }

    items.push({ label: '查看年級', route: `/grades/${segments[1]}` });
    return items;
  }

  private buildRaiseRulesBreadcrumbs(segments: string[]): BreadcrumbItem[] {
    const items: BreadcrumbItem[] = [{ label: '加薪規則查詢', route: '/raise-rules' }];

    if (segments.length === 1) return items;
    if (segments[1] === 'new') {
      items.push({ label: '新增加薪規則', route: '/raise-rules/new' });
      return items;
    }
    if (segments.length >= 3 && segments[2] === 'edit') {
      items.push({ label: '修改加薪規則', route: `/raise-rules/${segments[1]}/edit` });
      return items;
    }

    items.push({ label: '查看加薪規則', route: `/raise-rules/${segments[1]}` });
    return items;
  }

  private buildTuitionDraftsBreadcrumbs(segments: string[]): BreadcrumbItem[] {
    const items: BreadcrumbItem[] = [{ label: '學費工作底稿查詢', route: '/tuition-drafts' }];

    if (segments.length === 1) return items;
    if (segments[1] === 'new') {
      items.push({ label: '新增學費工作底稿版本', route: '/tuition-drafts/new' });
      return items;
    }
    if (segments.length >= 3 && segments[2] === 'edit') {
      items.push({
        label: '修改學費工作底稿版本',
        route: `/tuition-drafts/${segments[1]}/edit`,
      });
      return items;
    }
    if (segments.length >= 3 && segments[2] === 'content') {
      items.push({ label: '查看學費工作底稿', route: `/tuition-drafts/${segments[1]}/content` });
      return items;
    }

    items.push({ label: '查看學費工作底稿版本', route: `/tuition-drafts/${segments[1]}` });
    return items;
  }

  private buildCourseTemplatesBreadcrumbs(segments: string[]): BreadcrumbItem[] {
    const items: BreadcrumbItem[] = [{ label: '課表模板查詢', route: '/course-templates' }];

    if (segments.length === 1) return items;
    if (segments[1] === 'new') {
      items.push({ label: '新增課表模板', route: '/course-templates/new' });
      return items;
    }
    if (segments.length >= 3 && segments[2] === 'edit') {
      items.push({ label: '修改課表模板', route: `/course-templates/${segments[1]}/edit` });
      return items;
    }
    if (segments.length >= 3 && segments[2] === 'schedule') {
      items.push({ label: '課表模板預覽', route: `/course-templates/${segments[1]}/schedule` });
      return items;
    }

    items.push({ label: '查看課表模板', route: `/course-templates/${segments[1]}` });
    return items;
  }

  private buildCoursesBreadcrumbs(segments: string[]): BreadcrumbItem[] {
    const items: BreadcrumbItem[] = [{ label: '課程查詢', route: '/courses' }];

    if (segments.length === 1) return items;
    if (segments[1] === 'new') {
      items.push({ label: '新增課程', route: '/courses/new' });
      return items;
    }
    if (segments.length >= 3 && segments[2] === 'edit') {
      items.push({ label: '修改課程', route: `/courses/${segments[1]}/edit` });
      return items;
    }

    items.push({ label: '查看課程', route: `/courses/${segments[1]}` });
    return items;
  }

  private normalizeLabel(value: string): string {
    const normalized = decodeURIComponent(value || '').trim();
    return ROUTE_LABELS[normalized] ?? '目前頁面';
  }

  private hideUserMenu(): void {
    this.userMenu?.hide();
  }

  private navigateToProfile(): void {
    this.hideUserMenu();
    setTimeout(() => void this.router.navigateByUrl('/profile'), 0);
  }

  private handleLogout(): void {
    this.hideUserMenu();

    this.authApi.logout().subscribe({
      next: () => this.finalizeLogout(),
      error: () => this.finalizeLogout(),
    });
  }

  private finalizeLogout(): void {
    this.authSession.clearTokens();
    setTimeout(() => void this.router.navigateByUrl('/login'), 0);
  }
}
