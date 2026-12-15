import { inject } from '@angular/core';
import { CanActivateChildFn, Router } from '@angular/router';
import { map } from 'rxjs';

import { LAYOUT_SIDE_MENU_ITEMS } from '../layout/components/menu/models/layout-side-menu.constant';
import { FrontendAccessService } from './frontend-access.service';

type PageRule = { accessKey?: string; headquartersOnly?: boolean };

/** 側欄選單之頁面路徑（第一段，例如 `assistants`）→ 該選單項目之存取規則 */
const RULE_BY_SEGMENT: Record<string, PageRule> = Object.fromEntries(
  LAYOUT_SIDE_MENU_ITEMS.flatMap((group) => [group, ...(group.children ?? [])])
    .filter((item) => item.route && item.route !== '/')
    .map((item) => [
      String(item.route).replace(/^\//, '').split('/')[0],
      { accessKey: item.accessKey, headquartersOnly: item.headquartersOnly },
    ]),
);

/**
 * FR-1.3 頁面存取控管：直接輸入網址時套用側欄選單之規則，不開放之頁面導回首頁，不顯示頁面框架與操作按鈕（Q-15）。
 * - 限總部之頁面（headquartersOnly）：非總部一律導回首頁。
 * - 選單規則：只在該角色已設定前端路由規則（ruleId）時套用；未設定規則之角色取得之預設設定只開放首頁選單，
 *   分部人員仍須由首頁之常用功能進入其業務頁面（Q-25），因此不以預設設定擋下頁面，資料權限由後端 API 檢查。
 * 選單以外之網址不在此控管。
 */
export const pageAccessGuard: CanActivateChildFn = (_route, state) => {
  const segment = state.url.replace(/^\//, '').split(/[/?#]/)[0];
  const rule = RULE_BY_SEGMENT[segment];
  if (!rule) return true;

  const frontendAccess = inject(FrontendAccessService);
  const router = inject(Router);
  return frontendAccess.load().pipe(
    map(() => {
      if (rule.headquartersOnly && !frontendAccess.isHeadquarters())
        return router.createUrlTree(['/']);
      const configured = Boolean(frontendAccess.access()?.ruleId);
      if (configured && rule.accessKey && !frontendAccess.canShowMenu(rule.accessKey))
        return router.createUrlTree(['/']);
      return true;
    }),
  );
};
