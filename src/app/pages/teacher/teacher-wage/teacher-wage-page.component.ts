import { CommonModule } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import {
  HourlyWagesApiService,
  WageDetail,
  WageSelection,
} from '../../../apis/hourly-wages-api.service';

@Component({
  selector: 'app-teacher-wage-page',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <section class="wage-page">
      <h1>單堂時薪試算</h1>
      <p>輸入課程條件，檢視基本費與每條適用加薪規則。此試算不代表歷史結薪。</p>
      <form (ngSubmit)="calculate()">
        <label
          >課程類別
          <select name="formal" [(ngModel)]="formal" (ngModelChange)="invalidate()">
            <option value="正式">正式</option>
            <option value="儲備">儲備</option>
          </select></label
        >
        <label
          >老師
          <select name="teacherId" [(ngModel)]="teacherId" (ngModelChange)="invalidate()">
            <option value="">選擇老師</option>
            @for (teacher of teachers(); track teacher.key) {
              <option [value]="teacher.key">{{ teacher.value }}</option>
            }
          </select></label
        >
        <label
          >科目
          <select name="subjectId" [(ngModel)]="subjectId" (ngModelChange)="invalidate()">
            <option value="">選擇科目</option>
            @for (subject of subjects(); track subject.key) {
              <option [value]="subject.key">{{ subject.value }}</option>
            }
          </select></label
        >
        <fieldset>
          <legend>學生（選擇一至兩位）</legend>
          @for (student of students(); track student.key) {
            <label
              ><input
                type="checkbox"
                [checked]="studentIds.includes(student.key)"
                (change)="toggleStudent(student.key, $event)"
              />{{ student.value }}</label
            >
          }
        </fieldset>
        <button type="submit">計算</button>
      </form>
      @if (error()) {
        <p role="alert">{{ error() }}</p>
      }
      @if (detail(); as result) {
        <dl>
          <dt>基本費</dt>
          <dd>{{ result.baseFee }}</dd>
        </dl>
        @if (result.note) {
          <p>{{ result.note }}</p>
        }
        <h2>適用加薪規則</h2>
        @for (raise of result.appliedRaises; track raise.ruleId) {
          <dl>
            <dt>{{ raise.description }}</dt>
            <dd>+{{ raise.amount }}</dd>
          </dl>
        } @empty {
          <p>無適用加薪規則</p>
        }
        <strong>合計 {{ result.total }}</strong>
      }
    </section>
  `,
  styles: [
    `
      .wage-page {
        max-width: 760px;
        padding: 24px;
      }
      form {
        display: grid;
        gap: 16px;
      }
      label {
        display: grid;
        gap: 4px;
      }
      dl {
        display: flex;
        justify-content: space-between;
      }
    `,
  ],
})
export class TeacherWagePageComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly api = inject(HourlyWagesApiService);
  protected teacherId = this.route.snapshot.paramMap.get('id') ?? '';
  protected formal = '正式';
  protected subjectId = '';
  protected studentIds: string[] = [];
  protected readonly teachers = signal<WageSelection[]>([]);
  protected readonly subjects = signal<WageSelection[]>([]);
  protected readonly students = signal<WageSelection[]>([]);
  protected readonly detail = signal<WageDetail | null>(null);
  protected readonly error = signal('');
  private requestVersion = 0;

  constructor() {
    this.api
      .teachers()
      .subscribe({
        next: (items) => this.teachers.set(items),
        error: () => this.error.set('無法載入老師選項。'),
      });
    this.api
      .subjects()
      .subscribe({
        next: (items) => this.subjects.set(items),
        error: () => this.error.set('無法載入科目選項。'),
      });
    this.api
      .students()
      .subscribe({
        next: (items) => this.students.set(items),
        error: () => this.error.set('無法載入學生選項。'),
      });
  }

  protected toggleStudent(id: string, event: Event): void {
    this.invalidate();
    const checked = (event.target as HTMLInputElement).checked;
    this.studentIds = checked
      ? [...this.studentIds, id]
      : this.studentIds.filter((value) => value !== id);
  }

  protected calculate(): void {
    this.invalidate();
    this.error.set('');
    if (!this.teacherId) {
      this.error.set('請先選擇老師。');
      return;
    }
    const requestVersion = this.requestVersion;
    this.api
      .calculateDetail({
        teacherId: this.teacherId,
        studentIds: this.studentIds,
        formal: this.formal,
        subjectId: this.subjectId || null,
      })
      .subscribe({
        next: (detail) => {
          if (requestVersion === this.requestVersion) this.detail.set(detail);
        },
        error: () => {
          if (requestVersion === this.requestVersion)
            this.error.set('無法計算時薪，請確認課程條件與存取權限。');
        },
      });
  }

  protected invalidate(): void {
    this.requestVersion++;
    this.detail.set(null);
  }
}
