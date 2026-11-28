import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { ConfirmService } from '@core/confirm/confirm.service';
import { NotificationService } from '@core/notification/notification.service';
import { Button } from '@shared/ui/button/button';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ToastMessageOptions } from 'primeng/api';
import { ToastModule } from 'primeng/toast';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, ToastModule, ConfirmDialogModule, Button],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {
  private readonly notify = inject(NotificationService);
  protected readonly confirm = inject(ConfirmService);

  protected onToastClose(message: ToastMessageOptions | undefined): void {
    if (message) this.notify.onClosed(message);
  }
}
