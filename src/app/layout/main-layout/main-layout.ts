import { Component, DestroyRef, inject } from '@angular/core';
import { AudioStatusPoller } from '@core/audio/audio-status-poller.service';
import { Router, NavigationEnd } from '@angular/router';
import { filter } from 'rxjs';
import { RouterOutlet } from '@angular/router';
import { Header } from '@layout/header/header';
import { Sidebar } from '@layout/sidebar/sidebar';
import { DrawerModule } from 'primeng/drawer';


@Component({
  selector: 'app-main-layout',
  imports: [RouterOutlet, Header, Sidebar, DrawerModule],
  templateUrl: './main-layout.html',
  styleUrl: './main-layout.scss',
})
export class MainLayout {
  sidebarVisible = false;
  isChat = false;

 constructor(private router: Router) {
    // Spec 007: acompanha transcrições e análises de áudio enquanto a pessoa está logada
    const poller = inject(AudioStatusPoller);
    poller.start();
    inject(DestroyRef).onDestroy(() => poller.stop());

    this.router.events
      .pipe(filter(event => event instanceof NavigationEnd))
      .subscribe((event: NavigationEnd) => {
        this.sidebarVisible = false;
        this.isChat = event.urlAfterRedirects.includes('matia/chat');
      });
  }
}

