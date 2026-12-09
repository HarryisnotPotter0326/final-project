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
 * FR-1.3 頁面存取控管：直接輸入網址時，套用與側欄選單（LayoutSideMenuComponent.canShow）相同之規則。
 * 選單不開放之頁面導回首頁，不顯示頁面框架與操作按鈕（Q-15）；選單以外之網址不在此控管。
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
      if (rule.accessKey && !frontendAccess.canShowMenu(rule.accessKey))
        return router.createUrlTree(['/']);
      return true;
    }),
  );
};
