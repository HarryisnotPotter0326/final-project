import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, Router } from '@angular/router';
import { of } from 'rxjs';
import { describe, expect, it, vi } from 'vitest';

import { BillsApiService } from '../../../apis/bills-api.service';
import { StudentsApiService } from '../../../apis/students-api.service';
import { FrontendAccessService } from '../../../../shared/security/frontend-access.service';
import { DataListAction } from '../../../../shared/ui/data-list/data-list.model';
import { StudentBillQueryPageComponent } from './student-bill-query-page.component';

/**
 * T-04：BR-08 前端決策表（學生繳費單列表頁）。也是先前「通知家長」bug 的回歸測試。
 *
 * 條件 3 個（2³ = 8 列）：C1 角色（總部／分部）、C2 已通知分部、C3 是否為更新中的那一列。
 * 規則：總部看到「通知分部」，已通知分部時停用；分部看到「通知家長」，總部尚未通知分部時停用
 * 並提示「總部尚未通知分部」；更新中的那一列也停用。
 */
describe('StudentBillQueryPage 通知按鈕（T-04、BR-08）', () => {
  type Row = { id: string; isBranchNotified: boolean };

  function setup(isHeadquarters: boolean) {
    const billsApi = {
      listBills: vi.fn(() =>
        of({ ok: true, page: { content: [], totalElements: 0, totalPages: 0 } }),
      ),
      getParentPaymentMessage: vi.fn(() => of({ ok: true, data: '測試-家長訊息' })),
      markParentMessageSent: vi.fn(() => of({ ok: true })),
      markDepartmentMessageSent: vi.fn(() => of({ ok: true })),
      getDepartmentNotifications: vi.fn(() => of([])),
    };
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        { provide: BillsApiService, useValue: billsApi },
        {
          provide: StudentsApiService,
          useValue: { getStudent: () => of({ ok: true, data: { name: '測試-學生' } }) },
        },
        {
          provide: FrontendAccessService,
          useValue: { load: () => of(undefined), isHeadquarters: () => isHeadquarters },
        },
        { provide: Router, useValue: { navigate: vi.fn() } },
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: convertToParamMap({ id: 'student-1' }), data: {} } },
        },
      ],
    });
    const component = TestBed.runInInjectionContext(() => new StudentBillQueryPageComponent());
    const notifyAction = (): DataListAction<Row> => {
      const label = isHeadquarters ? '通知分部' : '通知家長';
      const action = component['actions']().find((a) => a.label === label);
      if (!action) throw new Error(`找不到按鈕：${label}`);
      return action as unknown as DataListAction<Row>;
    };
    return { component, billsApi, notifyAction };
  }

  // DataListAction 的 disabled／disabledReason 可能是值或函式，依 DataListComponent 的方式解析
  function isDisabled(action: DataListAction<Row>, target: Row): boolean {
    return typeof action.disabled === 'function' ? action.disabled(target) : !!action.disabled;
  }

  function reasonOf(action: DataListAction<Row>, target: Row): string | undefined {
    return typeof action.disabledReason === 'function'
      ? action.disabledReason(target)
      : action.disabledReason;
  }

  it.each([
    // 列, 角色, 已通知分部, 更新中, 預期停用, 預期提示（規則有指定才檢查）
    ['R1', '總部', false, false, false, null],
    ['R2', '總部', false, true, true, null],
    ['R3', '總部', true, false, true, null],
    ['R4', '總部', true, true, true, null],
    ['R5', '分部', false, false, true, '總部尚未通知分部'],
    ['R6', '分部', false, true, true, '總部尚未通知分部'],
    ['R7', '分部', true, false, false, null],
    ['R8', '分部', true, true, true, null],
  ] as const)(
    'BR08 %s：%s、已通知分部=%s、更新中=%s → 停用=%s',
    (_row, role, branchNotified, updating, disabled, reason) => {
      const { component, notifyAction } = setup(role === '總部');
      const target: Row = { id: 'bill-1', isBranchNotified: branchNotified };
      if (updating) component['updatingNotificationId'].set('bill-1');

      const action = notifyAction();
      expect(action.label).toBe(role === '總部' ? '通知分部' : '通知家長');
      expect(isDisabled(action, target)).toBe(disabled);
      if (reason) expect(reasonOf(action, target)).toBe(reason);
    },
  );

  it('BR08 更新中的是「另一列」時，這一列不受影響', () => {
    const { component, notifyAction } = setup(false);
    component['updatingNotificationId'].set('bill-other');

    expect(isDisabled(notifyAction(), { id: 'bill-1', isBranchNotified: true })).toBe(false);
  });

  it('BR08 回歸：分部對「總部尚未通知分部」的繳費單按通知家長，不開視窗也不呼叫 API', () => {
    const { component, billsApi, notifyAction } = setup(false);

    notifyAction().onClick({ id: 'bill-1', isBranchNotified: false });

    expect(component['notifyDialogVisible']()).toBe(false);
    expect(billsApi.getParentPaymentMessage).not.toHaveBeenCalled();
    expect(billsApi.markParentMessageSent).not.toHaveBeenCalled();
  });

  it('BR08 分部對已通知分部的繳費單按通知家長，開啟家長訊息視窗', () => {
    const { component, billsApi, notifyAction } = setup(false);

    notifyAction().onClick({ id: 'bill-1', isBranchNotified: true });

    expect(component['notifyDialogVisible']()).toBe(true);
    expect(billsApi.getParentPaymentMessage).toHaveBeenCalledWith('bill-1');
  });
});
