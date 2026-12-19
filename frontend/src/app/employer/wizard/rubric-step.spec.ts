import { TestBed } from '@angular/core/testing';
import { expect, it } from 'vitest';
import { OfferManagementService } from '../../core/api/offer-management.service';
import { TaskOwnerDto } from '../../core/models/api.models';
import { RubricStep } from './rubric-step';
import { WizardDrafts } from './wizard-drafts';

it('restores an unfinished rubric after reopening the step', async () => {
  TestBed.configureTestingModule({
    imports: [RubricStep],
    providers: [WizardDrafts, { provide: OfferManagementService, useValue: {} }],
  });
  const task: TaskOwnerDto = {
    taskId: 'task-1', title: 'Task', preliminaryDescription: '', detailedDescription: '',
    timeLimitMinutes: 30, deadline: null, responseFormat: ['pdf'], maxFiles: 3,
    maxFileSizeBytes: 10_485_760, passThreshold: 60, skills: [], rubricPreview: [],
  };
  const openStep = async () => {
    const fixture = TestBed.createComponent(RubricStep);
    fixture.componentRef.setInput('task', task);
    fixture.detectChanges();
    await fixture.whenStable();
    const name: HTMLInputElement = fixture.nativeElement.querySelector('input');
    return { fixture, name };
  };

  const first = await openStep();
  first.name.value = 'Draft criterion';
  first.name.dispatchEvent(new Event('input'));
  first.fixture.destroy();

  const reopened = await openStep();
  expect(reopened.name.value).toBe('Draft criterion');
});
