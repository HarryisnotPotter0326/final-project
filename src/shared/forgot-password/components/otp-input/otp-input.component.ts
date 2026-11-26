import {
  Component,
  ElementRef,
  EventEmitter,
  Input,
  Output,
  ViewChild,
  ChangeDetectionStrategy,
} from '@angular/core';

const onlyDigits = (s: string): string => (s ?? '').replace(/\D/g, '');

@Component({
  selector: 'app-otp-input',
  standalone: true,
  imports: [],
  templateUrl: './otp-input.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './otp-input.component.scss',
})
export class OtpInputComponent {
  @Input() length = 6;
  @Input() disabled = false;

  /** 外部傳入的整串 OTP */
  @Input() value = '';

  @Output() valueChange = new EventEmitter<string>();

  @ViewChild('hidden', { static: true }) hidden!: ElementRef<HTMLInputElement>;

  /** 目前游標要顯示在哪一格 */
  cursorIndex = 0;

  get digits(): string[] {
    const v = onlyDigits(this.value).slice(0, this.length);
    return Array.from({ length: this.length }, (_, i) => v[i] ?? '');
  }

  focusHidden(): void {
    if (this.disabled) return;
    this.hidden.nativeElement.focus();
  }

  onFocus(): void {
    // 游標預設落在第一個空格，若滿了就停最後一格
    const v = onlyDigits(this.value).slice(0, this.length);
    const firstEmpty = v.length < this.length ? v.length : this.length - 1;
    this.cursorIndex = Math.max(0, firstEmpty);
  }

  private emit(next: string): void {
    const v = onlyDigits(next).slice(0, this.length);
    this.valueChange.emit(v);

    // 更新游標位置下一個要填的格
    const idx = v.length < this.length ? v.length : this.length - 1;
    this.cursorIndex = Math.max(0, idx);

    // 同步 hidden input 顯示值
    queueMicrotask(() => {
      this.hidden.nativeElement.value = v;
    });
  }

  onInput(ev: Event): void {
    if (this.disabled) return;
    const el = ev.target as HTMLInputElement;
    this.emit(el.value);
  }

  onPaste(ev: ClipboardEvent): void {
    if (this.disabled) return;
    ev.preventDefault();
    const raw = ev.clipboardData?.getData('text') ?? '';
    this.emit(raw);
  }
  activeIndex = -1;

  clampIndex(n: number): number {
    const x = Math.max(0, Math.min(this.length - 1, n));
    return Number.isFinite(x) ? x : 0;
  }

  onKeyDownHidden(ev: KeyboardEvent): void {
    if (this.disabled) return;

    // Backspace
    if (ev.key === 'Backspace') {
      ev.preventDefault();
      const v = onlyDigits(this.value);
      this.valueChange.emit(v.slice(0, -1));
      return;
    }

    // 只收數字
    if (ev.key.length === 1) {
      if (/\D/.test(ev.key)) {
        ev.preventDefault();
        return;
      }

      ev.preventDefault();
      const v = onlyDigits(this.value);
      if (v.length >= this.length) return;
      const next = (v + ev.key).slice(0, this.length);
      this.valueChange.emit(next);
      this.activeIndex = this.clampIndex(next.length);
    }
  }

  onInputHidden(ev: Event): void {
    if (this.disabled) return;

    const el = ev.target as HTMLInputElement;
    const digits = onlyDigits(el.value).slice(0, this.length);
    if (digits !== this.value) this.valueChange.emit(digits);
    this.activeIndex = this.clampIndex(digits.length);
  }

  onKeyDown(ev: KeyboardEvent): void {
    if (this.disabled) return;

    if (ev.key === 'ArrowLeft') {
      ev.preventDefault();
      this.cursorIndex = Math.max(0, this.cursorIndex - 1);
      return;
    }

    if (ev.key === 'ArrowRight') {
      ev.preventDefault();
      this.cursorIndex = Math.min(this.length - 1, this.cursorIndex + 1);
      return;
    }

    if (ev.key === 'Backspace') {
      ev.preventDefault();

      const v = onlyDigits(this.value).slice(0, this.length);
      if (!v) {
        this.emit('');
        return;
      }

      this.emit(v.slice(0, -1));
      return;
    }

    if (ev.key.length === 1 && /\D/.test(ev.key)) {
      ev.preventDefault();
    }
  }
}
