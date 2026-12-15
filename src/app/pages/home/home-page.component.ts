import { CommonModule } from '@angular/common';
import { Component, computed, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';

import { PageTitleComponent } from '../../../shared/ui/page-title/page-title.component';
import { FrontendAccessService } from '../../../shared/security/frontend-access.service';
import {
  StatisticDashboard,
  StatisticMonthlyRevenue,
  StatisticMonthlyStudentCount,
  StatisticsApiService,
} from '../../apis/statistics-api.service';

type MetricCard = {
  label: string;
  value: string;
  tone: 'student' | 'revenue' | 'paid' | 'unpaid' | 'notify' | 'attendance' | 'overdue';
};

type QuickLink = {
  label: string;
  route: string;
  icon: string;
  tone: 'courses' | 'students' | 'payments' | 'teachers';
};

type RawChartPoint = {
  label: string;
  value: number;
};

type ChartPoint = RawChartPoint & {
  x: number;
  y: number;
};

type LineChartView = {
  points: ChartPoint[];
  polyline: string;
  area: string;
  max: number;
  yTicks: number[];
};

type ChartKind = 'student' | 'revenue';

type ChartHover = {
  kind: ChartKind;
  point: ChartPoint;
  index: number;
};

@Component({
  selector: 'app-home-page',
  standalone: true,
  imports: [CommonModule, RouterLink, PageTitleComponent],
  templateUrl: './home-page.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './home-page.component.scss',
})
export class HomePageComponent {
  private readonly statisticsApi = inject(StatisticsApiService);
  private readonly frontendAccess = inject(FrontendAccessService);

  protected readonly isLoading = signal(false);
  protected readonly errorMessage = signal('');
  protected readonly dashboard = signal<StatisticDashboard | null>(null);
  protected readonly chartHover = signal<ChartHover | null>(null);
  protected readonly isHeadquartersDashboard = computed(
    () => this.frontendAccess.dashboardVariant() === 'HEADQUARTERS',
  );
  protected readonly pageTitle = '首頁';

  protected readonly metrics = computed<MetricCard[]>(() => {
    const summary = this.dashboard()?.summary;

    return [
      {
        label: '本月學生新增人數',
        value: this.formatCount(summary?.monthlyNewStudentCount ?? 0),
        tone: 'student',
      },
      {
        label: '本月收益 (萬)',
        value: this.formatWan(summary?.monthlyRevenue ?? 0),
        tone: 'revenue',
      },
      {
        label: '本月已繳費數量',
        value: this.formatCount(summary?.monthlyPaidBillCount ?? 0),
        tone: 'paid',
      },
      {
        label: '本月尚未繳費數量',
        value: this.formatCount(summary?.monthlyUnpaidBillCount ?? 0),
        tone: 'unpaid',
      },
    ];
  });

  protected readonly branchMetrics = computed<MetricCard[]>(() => {
    const summary = this.dashboard()?.summary;

    return [
      {
        label: '待通知家長繳費(數量)',
        value: this.formatCount(summary?.monthlyUnpaidBillCount ?? 0),
        tone: 'notify',
      },
      {
        label: '堂課等待點名',
        value: this.formatCount(summary?.pendingAttendanceCount ?? 0),
        tone: 'attendance',
      },
      {
        label: '個繳費單過期尚未繳',
        value: this.formatCount(summary?.overdueUnpaidBillCount ?? 0),
        tone: 'overdue',
      },
    ];
  });

  protected readonly quickLinks: QuickLink[] = [
    {
      label: '前往課程',
      route: '/courses',
      icon: 'pi pi-calendar',
      tone: 'courses',
    },
    {
      label: '前往學生管理',
      route: '/students',
      icon: 'pi pi-id-card',
      tone: 'students',
    },
    {
      label: '前往繳費管理',
      route: '/payment-dashboard',
      icon: 'pi pi-credit-card',
      tone: 'payments',
    },
    {
      label: '前往老師管理',
      route: '/teachers',
      icon: 'pi pi-users',
      tone: 'teachers',
    },
  ];

  protected readonly studentChart = computed<LineChartView>(() =>
    this.buildChart(
      (this.dashboard()?.monthlyStudentCounts ?? []).map((item) => ({
        label: item.label,
        value: Number(item.count ?? 0),
      })),
    ),
  );

  protected readonly revenueChart = computed<LineChartView>(() =>
    this.buildChart(
      (this.dashboard()?.monthlyRevenues ?? []).map((item) => ({
        label: item.label,
        value: this.toWan(item.revenue ?? 0),
      })),
    ),
  );

  constructor() {
    this.frontendAccess.load().subscribe();
    this.fetchDashboard();
  }

  protected retry(): void {
    this.fetchDashboard();
  }

  protected valueLabel(value: number, unit = ''): string {
    if (!Number.isFinite(value)) return `0${unit}`;
    const digits = Math.abs(value) >= 10 ? 0 : 1;
    return `${value.toLocaleString('zh-TW', {
      maximumFractionDigits: digits,
      minimumFractionDigits: 0,
    })}${unit}`;
  }

  protected visibleXAxisLabels(points: ChartPoint[]): ChartPoint[] {
    if (points.length <= 6) return points;
    return points.filter(
      (_, index) => index === 0 || index === points.length - 1 || index % 2 === 1,
    );
  }

  protected onChartPointerMove(event: PointerEvent, kind: ChartKind, chart: LineChartView): void {
    const target = event.currentTarget;
    if (!(target instanceof SVGSVGElement)) return;

    const rect = target.getBoundingClientRect();
    const ratio = rect.width <= 0 ? 0 : (event.clientX - rect.left) / rect.width;
    const x = Math.min(92, Math.max(8, ratio * 100));
    const index = this.findNearestPointIndex(chart.points, x);

    this.chartHover.set({
      kind,
      point: chart.points[index],
      index,
    });
  }

  protected onChartPointerLeave(kind: ChartKind): void {
    const current = this.chartHover();
    if (current?.kind === kind) {
      this.chartHover.set(null);
    }
  }

  protected hoverFor(kind: ChartKind): ChartHover | null {
    const hover = this.chartHover();
    return hover?.kind === kind ? hover : null;
  }

  protected tooltipLeft(point: ChartPoint): string {
    return `${Math.min(84, Math.max(16, point.x))}%`;
  }

  protected tooltipTop(point: ChartPoint): string {
    return `${Math.min(76, Math.max(18, point.y))}%`;
  }

  protected pointLeft(point: ChartPoint): string {
    return `${point.x}%`;
  }

  protected pointTop(point: ChartPoint): string {
    return `${point.y}%`;
  }

  private fetchDashboard(): void {
    this.isLoading.set(true);
    this.errorMessage.set('');

    this.statisticsApi
      .getDashboard()
      .pipe(finalize(() => this.isLoading.set(false)))
      .subscribe((res) => {
        if (!res.ok || !res.data) {
          this.dashboard.set(null);
          this.errorMessage.set(res.message || '首頁資料載入失敗。');
          return;
        }

        this.dashboard.set(this.normalizeDashboard(res.data));
      });
  }

  private normalizeDashboard(data: StatisticDashboard): StatisticDashboard {
    return {
      ...data,
      summary: {
        monthlyRevenue: Number(data.summary?.monthlyRevenue ?? 0),
        monthlyNewStudentCount: Number(data.summary?.monthlyNewStudentCount ?? 0),
        monthlyPaidBillCount: Number(data.summary?.monthlyPaidBillCount ?? 0),
        monthlyUnpaidBillCount: Number(data.summary?.monthlyUnpaidBillCount ?? 0),
        pendingAttendanceCount: Number(data.summary?.pendingAttendanceCount ?? 0),
        overdueUnpaidBillCount: Number(data.summary?.overdueUnpaidBillCount ?? 0),
      },
      monthlyStudentCounts: this.ensureStudentMonths(data.monthlyStudentCounts ?? []),
      monthlyRevenues: this.ensureRevenueMonths(data.monthlyRevenues ?? []),
    };
  }

  private ensureStudentMonths(
    items: StatisticMonthlyStudentCount[],
  ): StatisticMonthlyStudentCount[] {
    return items.map((item) => ({
      ...item,
      count: Number(item.count ?? 0),
    }));
  }

  private ensureRevenueMonths(items: StatisticMonthlyRevenue[]): StatisticMonthlyRevenue[] {
    return items.map((item) => ({
      ...item,
      revenue: Number(item.revenue ?? 0),
    }));
  }

  private buildChart(points: RawChartPoint[]): LineChartView {
    const normalized = points.length ? points : this.emptyPoints();
    const maxValue = Math.max(...normalized.map((point) => point.value), 0);
    const max = maxValue <= 0 ? 1 : this.roundChartMax(maxValue);
    const chartPoints = normalized.map((point, index) => {
      const x = normalized.length === 1 ? 50 : 8 + (index * 84) / (normalized.length - 1);
      const y = 82 - (point.value / max) * 62;
      return {
        ...point,
        x,
        y,
      };
    });
    const coordinates = chartPoints.map((point) => `${point.x.toFixed(2)},${point.y.toFixed(2)}`);

    const first = coordinates[0];
    const last = coordinates[coordinates.length - 1];

    return {
      points: chartPoints,
      polyline: coordinates.join(' '),
      area: `8,88 ${first} ${coordinates.join(' ')} ${last} 92,88`,
      max,
      yTicks: [max, max / 2, 0],
    };
  }

  private emptyPoints(): RawChartPoint[] {
    return Array.from({ length: 12 }, (_, index) => ({
      label: `${index + 1}`,
      value: 0,
    }));
  }

  private findNearestPointIndex(points: ChartPoint[], x: number): number {
    if (!points.length) return 0;

    return points.reduce((nearestIndex, point, index) => {
      const currentDistance = Math.abs(point.x - x);
      const nearestDistance = Math.abs(points[nearestIndex].x - x);
      return currentDistance < nearestDistance ? index : nearestIndex;
    }, 0);
  }

  private roundChartMax(value: number): number {
    const magnitude = Math.pow(10, Math.floor(Math.log10(value)));
    return Math.ceil(value / magnitude) * magnitude;
  }

  private formatCount(value: number): string {
    return Math.round(Number(value ?? 0)).toLocaleString('zh-TW');
  }

  private formatWan(value: number): string {
    return this.toWan(value).toLocaleString('zh-TW', {
      maximumFractionDigits: 1,
      minimumFractionDigits: 0,
    });
  }

  private toWan(value: number): number {
    return Number(value ?? 0) / 10000;
  }
}
