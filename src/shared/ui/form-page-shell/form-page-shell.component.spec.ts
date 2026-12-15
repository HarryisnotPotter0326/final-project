// @vitest-environment jsdom

import '@angular/compiler';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';

import { FormPageShellComponent } from './form-page-shell.component';

describe('FormPageShellComponent', () => {
  beforeEach(() => TestBed.resetTestingModule());

  it('錯誤訊息是可被輔助工具讀取的警示', () => {
    TestBed.configureTestingModule({ imports: [FormPageShellComponent] });
    const fixture = TestBed.createComponent(FormPageShellComponent);
    fixture.componentInstance.errorMessage = '計算失敗';
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="alert"]')?.textContent).toContain(
      '計算失敗',
    );
  });
});
