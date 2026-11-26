import { CommonModule } from '@angular/common';
import { Component, computed, inject, signal, ChangeDetectionStrategy } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs';

import { ButtonModule } from 'primeng/button';
import { DatePickerModule } from 'primeng/datepicker';
import { DialogModule } from 'primeng/dialog';

import {
  SemesterTransferApiService,
  SemesterTransferDashboard,
  SemesterTransferHistory,
} from '../../apis/semester-transfer-api.service';
import { PageTitleComponent } from '../../../shared/ui/page-title/page-title.component';

@Component({
  selector: 'app-semester-transfer-page',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ButtonModule,
    DatePickerModule,
    DialogModule,
    PageTitleComponent,
  ],
  templateUrl: './semester-transfer-page.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './semester-transfer-page.component.scss',
})
export class SemesterTransferPageComponent {
  private readonly api = inject(SemesterTransferApiService);

  protected readonly dashboard = signal<SemesterTransferDashboard | null>(null);
  protected readonly transferDate = signal<Date | null>(null);
  protected readonly transferTime = signal<Date | null>(null);
  protected readonly isLoading = signal(true);
  protected readonly isSaving = signal(false);
  protected readonly isTriggering = signal(false);
  protected readonly confirmDialogVisible = signal(false);
  protected readonly message = signal('');
  protected readonly messageType = signal<'success' | 'error'>('success');

  protected readonly executedThisYear = computed(() => Boolean(this.dashboard()?.executedThisYear));
  protected readonly currentYear = computed(
    () => this.dashboard()?.currentYear ?? new Date().getFullYear(),
  );
  protected readonly affectedStudentCount = computed(
    () => this.dashboard()?.affectedStudentCount ?? 0,
  );
  protected readonly canSave = computed(
    () =>
      Boolean(this.transferDate() && this.transferTime()) &&
      this.formatSelectedValue() !== this.dashboard()?.autoTriggerValue,
  );

  constructor() {
    this.loadDashboard();
  }

  protected saveSettings(): void {
    const value = this.formatSelectedValue();
    if (!value || this.isSaving()) return;

    this.isSaving.set(true);
    this.clearMessage();
    this.api
      .updateSettings(value)
      .pipe(finalize(() => this.isSaving.set(false)))
      .subscribe((result) => {
        if (!result.ok || !result.data) {
          this.showMessage(result.message || '自動轉換設定儲存失敗', 'error');
          return;
        }
        this.applyDashboard(result.data);
        this.showMessage('自動轉換設定已儲存', 'success');
      });
  }

  protected openConfirmDialog(): void {
    if (this.executedThisYear() || this.isTriggering()) return;
    this.confirmDialogVisible.set(true);
  }

  protected closeConfirmDialog(): void {
    if (!this.isTriggering()) this.confirmDialogVisible.set(false);
  }

  protected triggerTransfer(): void {
    if (this.executedThisYear() || this.isTriggering()) return;

    this.isTriggering.set(true);
    this.clearMessage();
    this.api
      .trigger()
      .pipe(finalize(() => this.isTriggering.set(false)))
      .subscribe((result) => {
        if (!result.ok || !result.data) {
          this.showMessage(result.message || '學年轉換執行失敗', 'error');
          return;
        }

        this.confirmDialogVisible.set(false);
        this.showMessage(
          `轉換完成，共更新 ${result.data.transferredStudentCount} 位學生的年級。`,
          'success',
        );
        this.loadDashboard(false);
      });
  }

  protected formatNextTrigger(): string {
    const raw = this.dashboard()?.nextAutoTriggerAt;
    if (!raw) return '尚未設定';
    return this.formatDateTime(raw);
  }

  protected formatHistoryDate(value: string): string {
    return this.formatDateTime(value);
  }

  protected triggerTypeLabel(history: SemesterTransferHistory): string {
    return history.triggerType === 'AUTOMATIC' ? '系統自動' : '手動執行';
  }

  private loadDashboard(showLoading = true): void {
    if (showLoading) this.isLoading.set(true);
    this.api
      .getDashboard()
      .pipe(finalize(() => this.isLoading.set(false)))
      .subscribe((result) => {
        if (!result.ok || !result.data) {
          this.showMessage(result.message || '學年轉換資料載入失敗', 'error');
          return;
        }
        this.applyDashboard(result.data);
      });
  }

  private applyDashboard(dashboard: SemesterTransferDashboard): void {
    this.dashboard.set(dashboard);
    const match = /^(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(dashboard.autoTriggerValue);
    if (!match) {
      this.transferDate.set(null);
      this.transferTime.set(null);
      return;
    }

    const year = dashboard.currentYear || new Date().getFullYear();
    this.transferDate.set(new Date(year, Number(match[1]) - 1, Number(match[2])));
    this.transferTime.set(new Date(year, 0, 1, Number(match[3]), Number(match[4])));
  }

  private formatSelectedValue(): string {
    const date = this.transferDate();
    const time = this.transferTime();
    if (!date || !time) return '';
    return `${this.pad(date.getMonth() + 1)}-${this.pad(date.getDate())}T${this.pad(time.getHours())}:${this.pad(time.getMinutes())}`;
  }

  private formatDateTime(value: string): string {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '-';
    return new Intl.DateTimeFormat('zh-TW', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      weekday: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(date);
  }

  private pad(value: number): string {
    return String(value).padStart(2, '0');
  }

  private showMessage(message: string, type: 'success' | 'error'): void {
    this.message.set(message);
    this.messageType.set(type);
  }

  private clearMessage(): void {
    this.message.set('');
  }
}
