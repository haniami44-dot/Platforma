import { Injectable } from '@angular/core';
import { FileFormat, WorkDimension, WorkMode } from '../../core/models/api.models';
import { CriterionDraft } from './rubric-validation';

export interface OfferFormDraft {
  title: string;
  position: string;
  description: string;
  city: string;
  workMode: WorkMode | '';
  workDimension: WorkDimension | '';
  categoryId: string;
  applicationLimit: number | null;
  skillIds: string[];
}

export interface TaskFormDraft {
  title: string;
  preliminaryDescription: string;
  detailedDescription: string;
  graderNote: string;
  timeLimitMinutes: number | null;
  deadline: string;
  passThreshold: number | null;
  responseFormat: FileFormat[];
}

@Injectable()
export class WizardDrafts {
  offer: Partial<OfferFormDraft> = {};
  task: { taskId: string | null; fields: TaskFormDraft } | null = null;
  rubric: { taskId: string; criteria: CriterionDraft[] } | null = null;
}
