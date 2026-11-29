import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import type { HealthResponse } from '../../../shared/api';
import { ApiService } from './api.service';

@Component({
  selector: 'app-root',
  imports: [RouterLink, RouterOutlet],
  templateUrl: './app.html',
  styleUrl: './app.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {
  private readonly api = inject(ApiService);

  // A signal, because the response arrives in a callback: a plain field would not redraw the page.
  private readonly health = signal<HealthResponse | null>(null);
  protected readonly isKeyMissing = computed(() => this.health()?.llm === false);

  constructor() {
    this.api.getHealth().subscribe({
      next: (health) => this.health.set(health),
      // A failed health request shows no line: a screen that needs the server says so itself.
      error: () => undefined,
    });
  }
}
