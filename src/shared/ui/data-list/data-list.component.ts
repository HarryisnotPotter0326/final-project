// src/shared/ui/data-list/data-list.component.ts

import { Component, EventEmitter, Input, Output, ChangeDetectionStrategy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { TableModule } from 'primeng/table';
import { ButtonModule } from 'primeng/button';
import { SelectModule } from 'primeng/select';
import type { ButtonSeverity } from 'primeng/button';

import { DataListAction, DataListColumn } from './data-list.model';

@Component({
  selector: 'app-data-list',
  standalone: true,
  imports: [CommonModule, FormsModule, TableModule, ButtonModule, SelectModule],
  templateUrl: './data-list.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './data-list.component.scss',
})
export class DataListComponent<T extends Record<string, any>> {
  @Input({ required: true }) columns: DataListColumn<T>[] = [];
  @Input({ required: true }) rows: T[] = [];
  @Input() emptyMessage: string = '目前尚無資料';
  @Input() sortOptions: Array<{ label: string; value: string }> = [];
  @Input() sortValue?: string;
  @Output() sortChange = new EventEmitter<string>();

  @Input() actions: DataListAction<T>[] = [];
  @Input() selectable = false;
  @Input() rowKey = 'id';
  @Input() selectedKeys: string[] = [];
  @Output() selectedKeysChange = new EventEmitter<string[]>();

  protected getCellValue(row: T, field: keyof T | string): unknown {
    return (row as Record<string, unknown>)[String(field)];
  }

  protected getRowKey(row: T): string {
    const value = (row as Record<string, unknown>)[this.rowKey];
    return value == null ? '' : String(value);
  }

  protected isRowSelected(row: T): boolean {
    const key = this.getRowKey(row);
    return !!key && this.selectedKeys.includes(key);
  }

  protected areAllRowsSelected(): boolean {
    const keys = this.visibleRowKeys();
    return keys.length > 0 && keys.every((key) => this.selectedKeys.includes(key));
  }

  protected onToggleAllRows(checked: boolean): void {
    const visibleKeys = this.visibleRowKeys();
    const next = new Set(this.selectedKeys);

    if (checked) visibleKeys.forEach((key) => next.add(key));
    else visibleKeys.forEach((key) => next.delete(key));

    this.selectedKeysChange.emit([...next]);
  }

  protected onToggleRow(row: T, checked: boolean): void {
    const key = this.getRowKey(row);
    if (!key) return;

    const next = new Set(this.selectedKeys);
    if (checked) next.add(key);
    else next.delete(key);
    this.selectedKeysChange.emit([...next]);
  }

  protected normalizeSeverity(input?: DataListAction<T>['severity']): ButtonSeverity | undefined {
    if (!input) return undefined;

    switch (input) {
      case 'warning':
        return 'warn';
      case 'danger':
        return 'danger';
      default:
        return input as ButtonSeverity;
    }
  }

  protected getActionLabel(action: DataListAction<T>, row: T): string {
    return typeof action.label === 'function' ? action.label(row) : action.label;
  }

  protected isActionDisabled(action: DataListAction<T>, row: T): boolean {
    return typeof action.disabled === 'function' ? action.disabled(row) : Boolean(action.disabled);
  }

  protected getActionTitle(action: DataListAction<T>, row: T): string | null {
    if (!this.isActionDisabled(action, row) || !action.disabledReason) return null;
    return typeof action.disabledReason === 'function'
      ? action.disabledReason(row)
      : action.disabledReason;
  }

  private visibleRowKeys(): string[] {
    return this.rows.map((row) => this.getRowKey(row)).filter(Boolean);
  }
}
