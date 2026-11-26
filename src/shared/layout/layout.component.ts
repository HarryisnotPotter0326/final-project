import { Component, ChangeDetectionStrategy } from '@angular/core';
import { RouterOutlet } from '@angular/router';

import { LayoutHeaderComponent } from './components/header/layout-header.component';
import { LayoutSideMenuComponent } from './components/menu/layout-side-menu.component';

@Component({
  selector: 'app-layout',
  standalone: true,
  imports: [LayoutHeaderComponent, LayoutSideMenuComponent, RouterOutlet],
  templateUrl: './layout.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './layout.component.scss',
})
export class LayoutComponent {}
