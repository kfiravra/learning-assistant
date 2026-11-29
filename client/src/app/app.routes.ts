import { Routes } from '@angular/router';

import { ExerciseScreen } from './exercise-screen/exercise-screen';
import { ListScreen } from './list-screen/list-screen';

export const routes: Routes = [
  { path: '', pathMatch: 'full', component: ListScreen },
  { path: 'exercise/:id', component: ExerciseScreen },
  { path: '**', redirectTo: '' },
];
