import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import type { HealthResponse } from '../../../shared/api';
import { ApiService } from './api.service';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet],
  templateUrl: './app.html',
  styleUrl: './app.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {
  private readonly api = inject(ApiService);

  // Signals, because the response arrives in a callback: a plain field would not redraw the page.
  protected readonly health = signal<HealthResponse | null>(null);
  protected readonly healthFailed = signal(false);

  constructor() {
    this.api.health().subscribe({
      next: (health) => this.health.set(health),
      error: () => this.healthFailed.set(true),
    });
  }
}
