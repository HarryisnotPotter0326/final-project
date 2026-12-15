import {
  Component,
  EventEmitter,
  Input,
  Output,
  OnChanges,
  SimpleChanges,
  signal,
  ChangeDetectionStrategy,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule } from '@angular/forms';

import { ButtonModule } from 'primeng/button';
import { SelectModule } from 'primeng/select';
import { DatePickerModule } from 'primeng/datepicker';
import { InputTextModule } from 'primeng/inputtext';

import { QueryFilterField } from './query-filter.model';

@Component({
  selector: 'app-query-filter',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    ButtonModule,
    SelectModule,
    DatePickerModule,
    InputTextModule,
  ],
  templateUrl: './query-filter.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrls: ['./query-filter.component.scss'],
})
export class QueryFilterComponent implements OnChanges {
  @Input({ required: true }) fields: QueryFilterField[] = [];
  @Input() values: Record<string, unknown> | null = null;

  /** 初始值 */
  @Input() initialValue: Record<string, any> = {};

  /** 收合設定 */
  @Input() title = '查詢條件';
  @Input() collapsible = true;
  @Input() defaultCollapsed = true;

  /** 點搜尋才 emit */
  @Output() search = new EventEmitter<Record<string, any>>();
  @Output() reset = new EventEmitter<void>();

  protected form!: FormGroup;

  /** 收合狀態 */
  protected readonly collapsed = signal(this.defaultCollapsed);

  constructor(private readonly fb: FormBuilder) {}

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['defaultCollapsed'] || changes['collapsible']) {
      this.collapsed.set(this.collapsible ? Boolean(this.defaultCollapsed) : false);
    }

    const shouldRebuildForm = !this.form || !!changes['fields'] || !!changes['initialValue'];

    if (shouldRebuildForm) {
      this.buildForm();
    }

    if (changes['values'] && this.form) {
      this.patchExternalValues();
    }
  }

  private buildForm(): void {
    const group: Record<string, any> = {};

    for (const field of this.fields) {
      group[field.key] = [this.initialValue?.[field.key] ?? null];
    }

    this.form = this.fb.group(group);

    // 建立完 form 後，再把外部 values patch 進來
    this.patchExternalValues();
  }

  private patchExternalValues(): void {
    if (!this.form || !this.values) return;

    const patch: Record<string, unknown> = {};

    for (const field of this.fields) {
      const key = field.key;

      if (Object.prototype.hasOwnProperty.call(this.values, key)) {
        patch[key] = this.values[key];
      }
    }

    this.form.patchValue(patch, { emitEvent: false });
  }

  protected toggleCollapsed(): void {
    this.collapsed.update((v) => !v);
  }

  protected onSearch(): void {
    const raw = this.form.getRawValue();

    const cleaned: Record<string, any> = {};
    for (const [k, v] of Object.entries(raw)) {
      if (v === null || v === undefined) continue;
      if (typeof v === 'string' && v.trim() === '') continue;
      cleaned[k] = v;
    }

    this.search.emit(cleaned);
  }

  protected onReset(): void {
    this.form.reset();
    this.reset.emit();
  }

  /** span class */
  protected fieldSpanClass(field: QueryFilterField): string {
    const span = (field as any).span ?? 1;
    return span > 1 ? `span-${span}` : '';
  }
}
