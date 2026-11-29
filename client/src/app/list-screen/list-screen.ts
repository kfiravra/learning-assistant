import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { PublicExercise } from '../../../../shared/api';
import { ApiService } from '../api.service';
import { TextWithMath } from '../text-with-math';

interface SubjectWithExercises {
  subjectId: string;
  subjectName: string;
  exercises: PublicExercise[];
}

// Subjects and exercises keep the order the server returned: a subject stands where its first exercise stood.
function groupBySubject(exercises: PublicExercise[]): SubjectWithExercises[] {
  const subjects: SubjectWithExercises[] = [];
  for (const exercise of exercises) {
    const subject = subjects.find((known) => known.subjectId === exercise.subjectId);
    if (subject) {
      subject.exercises.push(exercise);
    } else {
      subjects.push({
        subjectId: exercise.subjectId,
        subjectName: exercise.subjectName,
        exercises: [exercise],
      });
    }
  }
  return subjects;
}

@Component({
  selector: 'app-list-screen',
  imports: [RouterLink, TextWithMath],
  templateUrl: './list-screen.html',
  styleUrl: './list-screen.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ListScreen {
  private readonly api = inject(ApiService);

  // null until the list arrives.
  private readonly exercises = signal<PublicExercise[] | null>(null);
  protected readonly hasFailed = signal(false);
  protected readonly isLoading = computed(() => this.exercises() === null && !this.hasFailed());
  protected readonly subjects = computed(() => groupBySubject(this.exercises() ?? []));

  constructor() {
    this.api.getExercises().subscribe({
      next: (exercises) => this.exercises.set(exercises),
      error: () => this.hasFailed.set(true),
    });
  }
}
