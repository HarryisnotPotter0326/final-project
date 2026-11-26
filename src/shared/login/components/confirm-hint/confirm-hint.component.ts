import { Component, Input, ChangeDetectionStrategy } from '@angular/core';

@Component({
  selector: 'app-confirm-hint',
  standalone: true,
  imports: [],
  templateUrl: './confirm-hint.component.html',
  changeDetection: ChangeDetectionStrategy.Eager,
  styleUrl: './confirm-hint.component.scss',
})
export class ConfirmHintComponent {
  @Input({ required: true }) visible = false;
  @Input({ required: true }) ok = false;
}
