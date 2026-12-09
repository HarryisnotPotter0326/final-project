import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { describe, expect, it } from 'vitest';

import { FrontendAccessService } from '../../../shared/security/frontend-access.service';
import { StatisticDashboard, StatisticsApiService } from '../../apis/statistics-api.service';
import { HomePageComponent } from './home-page.component';

type BranchCard = { label: string; value: string };

/**
 * T-22 回歸：分部版首頁之待辦統計（UC-18、FR-7.1）。
 * 卡片數字應來自統計 API（GET /api/statistic），不可固定顯示。
 */
describe('HomePage 分部待辦統計（UC-18）', () => {
  function setup(summary: Record<string, number>) {
    const dashboard = {
      rangeStart: '2026-01-01',
      rangeEnd: '2026-12-31',
      summary,
      monthlyStudentCounts: [],
      monthlyRevenues: [],
    } as unknown as StatisticDashboard;
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        {
          provide: StatisticsApiService,
          useValue: { getDashboard: () => of({ ok: true, message: '', data: dashboard }) },
        },
        { provide: FrontendAccessService, useValue: { load: () => of(null) } },
      ],
    });
    const page = TestBed.runInInjectionContext(() => new HomePageComponent());
    const cards = (page as unknown as { branchMetrics: () => BranchCard[] }).branchMetrics();
    return (label: string) => cards.find((c) => c.label === label)?.value;
  }

  const base = {
    monthlyRevenue: 0,
    monthlyNewStudentCount: 0,
    monthlyPaidBillCount: 0,
    monthlyUnpaidBillCount: 4,
  };

  it('「待通知家長繳費」顯示統計 API 之本月尚未繳費數量', () => {
    expect(setup(base)('待通知家長繳費(數量)')).toBe('4');
  });

  // 統計 API 目前沒有這兩項計數；欄位名稱為修正時之建議，修正後依實際名稱調整
  it.skip('DEF-10 「堂課等待點名」「個繳費單過期尚未繳」依統計 API 顯示（目前固定顯示 0）', () => {
    const card = setup({ ...base, pendingAttendanceCount: 3, overdueUnpaidBillCount: 2 });
    expect(card('堂課等待點名')).toBe('3');
    expect(card('個繳費單過期尚未繳')).toBe('2');
  });
});
