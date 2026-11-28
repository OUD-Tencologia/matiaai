import { Component, inject, Output, EventEmitter } from '@angular/core';
import { ToolbarModule } from 'primeng/toolbar';
import { InputTextModule } from 'primeng/inputtext';
import { TooltipModule } from 'primeng/tooltip';
import { AuthService } from '@core/auth/auth.service';
import { Button } from '@shared/ui/button/button';
import { Avatar } from '@shared/ui/avatar/avatar';
import { Skeleton } from '@shared/ui/skeleton/skeleton';

@Component({
  selector: 'app-header',
  imports: [Button, Avatar, Skeleton, ToolbarModule, InputTextModule, TooltipModule],
  templateUrl: './header.html',
  styleUrl: './header.scss',
})
export class Header {

  authService = inject(AuthService);
  user = this.authService.currentUser;

  @Output() toggleMenu = new EventEmitter<void>();

 
 logout() {
    this.authService.logout();
  }
}