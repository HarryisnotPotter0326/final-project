import { Component, EventEmitter, Input, Output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { ButtonModule } from 'primeng/button';

@Component({
    selector: 'app-forgot-email-step',
    standalone: true,
    imports: [FormsModule, InputTextModule, ButtonModule],
    templateUrl: './email-step.component.html',
    styleUrl: './email-step.component.scss',
})
export class EmailStepComponent {
    @Input() email = '';
    @Input() disabled = false;

    @Output() emailChange = new EventEmitter<string>();
    @Output() submit = new EventEmitter<void>();
}