import { CommonModule } from '@angular/common';
import { Component, computed, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { Router, RouterModule } from '@angular/router';
import { ButtonModule } from 'primeng/button';

import { LAYOUT_SIDE_MENU_ITEMS } from './models/layout-side-menu.constant';
import { LayoutSideMenuItem } from './models/layout-side-menu.model';
import { APP_BRAND } from '../../../config/brand.config';
import { FrontendAccessService } from '../../../security/frontend-access.service';

@Component({
  selector: 'app-layout-side-menu',
  standalone: true,
  imports: [CommonModule, ButtonModule, RouterModule],
  templateUrl: './layout-side-menu.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './layout-side-menu.component.scss',
})
export class LayoutSideMenuComponent {
  private readonly router = inject(Router);
  private readonly frontendAccess = inject(FrontendAccessService);

  protected readonly isPinned = signal(true);
  protected readonly isHovering = signal(false);
  protected readonly isCollapsed = computed(() => !(this.isPinned() || this.isHovering()));

  protected readonly menuItems = computed<LayoutSideMenuItem[]>(() =>
    LAYOUT_SIDE_MENU_ITEMS.map((item) => ({
      ...item,
      children: item.children?.filter((child) =>
        this.canShow(child.accessKey, child.headquartersOnly),
      ),
    })).filter(
      (item) =>
        this.canShow(item.accessKey, item.headquartersOnly) &&
        (item.route || item.children?.length),
    ),
  );
  protected readonly brandName = APP_BRAND.name;
  protected readonly brandSubtitle = APP_BRAND.subtitle;

  /** 每個群組的展開狀態（key -> boolean） */
  protected readonly expanded = signal<Record<string, boolean>>(
    Object.fromEntries(LAYOUT_SIDE_MENU_ITEMS.map((i) => [i.key, Boolean(i.defaultExpanded)])),
  );

  constructor() {
    this.frontendAccess.load().subscribe();
  }

  togglePin(): void {
    this.isPinned.update((value) => !value);
  }

  setHover(isHovering: boolean): void {
    this.isHovering.set(isHovering);
  }

  isExpanded(item: LayoutSideMenuItem): boolean {
    return Boolean(this.expanded()[item.key]);
  }

  toggleGroup(item: LayoutSideMenuItem): void {
    if (!item.children?.length) return;

    this.expanded.update((m) => ({
      ...m,
      [item.key]: !m[item.key],
    }));
  }

  isActiveRoute(route: string): boolean {
    const url = this.router.url;
    return url === route || url.startsWith(route + '/');
  }

  private canShow(accessKey?: string, headquartersOnly = false): boolean {
    if (headquartersOnly && !this.frontendAccess.isHeadquarters()) return false;
    return accessKey ? this.frontendAccess.canShowMenu(accessKey) : true;
  }
}
