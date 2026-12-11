import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Subscription, forkJoin } from 'rxjs';
import { DictionariesService } from '../../core/api/dictionaries.service';
import { toUserMessage } from '../../core/api/api-error';
import { OffersService } from '../../core/api/offers.service';
import {
  CategoryDto,
  OfferDto,
  PagedResult,
  SkillDto,
  WorkDimension,
  WorkMode,
} from '../../core/models/api.models';
import { WORK_DIMENSION_LABELS, WORK_MODE_LABELS } from '../../shared/labels';
import { OfferCard } from './offer-card';

const PAGE_SIZE = 6;

/** Lista ofert z wyszukiwarką i filtrami (ekran_startowy.png, ekran_oferty.png). */
@Component({
  selector: 'app-offers-page',
  imports: [FormsModule, OfferCard],
  templateUrl: './offers-page.html',
  styleUrl: './offers-page.scss',
})
export class OffersPage implements OnInit {
  private readonly offersApi = inject(OffersService);
  private readonly dictionaries = inject(DictionariesService);
  private readonly destroyRef = inject(DestroyRef);
  private request?: Subscription;

  // Opcje filtrów
  protected readonly workModes = Object.entries(WORK_MODE_LABELS) as [WorkMode, string][];
  protected readonly workDimensions = Object.entries(WORK_DIMENSION_LABELS) as [WorkDimension, string][];
  protected readonly categories = signal<CategoryDto[]>([]);
  private readonly allSkills = signal<SkillDto[]>([]);

  // Wartości filtrów
  protected readonly search = signal('');
  protected readonly city = signal('');
  protected readonly categoryId = signal('');
  protected readonly workMode = signal<WorkMode | ''>('');
  protected readonly workDimension = signal<WorkDimension | ''>('');
  protected readonly skillIds = signal<string[]>([]);
  protected readonly page = signal(1);

  // Stan zapytania
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly result = signal<PagedResult<OfferDto> | null>(null);

  /** Umiejętności do wyboru: wszystkie albo tylko z wybranej kategorii. */
  protected readonly visibleSkills = computed(() => {
    const category = this.categoryId();
    return category ? this.allSkills().filter((s) => s.categoryId === category) : this.allSkills();
  });

  protected readonly totalPages = computed(() => {
    const r = this.result();
    return r ? Math.max(1, Math.ceil(r.totalCount / r.pageSize)) : 1;
  });

  protected readonly hasFilters = computed(
    () =>
      !!(this.search() || this.city() || this.categoryId() || this.workMode() || this.workDimension()) ||
      this.skillIds().length > 0,
  );

  ngOnInit(): void {
    this.destroyRef.onDestroy(() => this.request?.unsubscribe());
    // Słowniki są tylko dodatkiem do filtrów - ich błąd nie blokuje listy ofert.
    forkJoin([this.dictionaries.categories(), this.dictionaries.skills()]).subscribe({
      next: ([categories, skills]) => {
        this.categories.set(categories);
        this.allSkills.set(skills);
      },
      error: () => undefined,
    });
    this.load();
  }

  /** Zmiana filtra: wraca na pierwszą stronę i pobiera ofertę od nowa. */
  protected apply(): void {
    this.page.set(1);
    this.load();
  }

  protected onCategoryChange(id: string): void {
    this.categoryId.set(id);
    // Odznacz umiejętności spoza wybranej kategorii.
    const allowed = new Set(this.visibleSkills().map((s) => s.skillId));
    this.skillIds.update((ids) => ids.filter((x) => allowed.has(x)));
    this.apply();
  }

  protected toggleSkill(id: string): void {
    this.skillIds.update((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]));
    this.apply();
  }

  protected clearFilters(): void {
    this.search.set('');
    this.city.set('');
    this.categoryId.set('');
    this.workMode.set('');
    this.workDimension.set('');
    this.skillIds.set([]);
    this.apply();
  }

  protected goToPage(page: number): void {
    this.page.set(page);
    this.load();
  }

  protected load(): void {
    this.request?.unsubscribe(); // ignoruj spóźnioną odpowiedź poprzedniego zapytania
    this.loading.set(true);
    this.error.set(null);
    this.request = this.offersApi
      .list({
        search: this.search().trim() || undefined,
        city: this.city().trim() || undefined,
        categoryId: this.categoryId() || undefined,
        workMode: this.workMode() || undefined,
        workDimension: this.workDimension() || undefined,
        skillIds: this.skillIds(),
        page: this.page(),
        pageSize: PAGE_SIZE,
      })
      .subscribe({
        next: (result) => {
          this.result.set(result);
          this.loading.set(false);
        },
        error: (err) => {
          this.error.set(toUserMessage(err));
          this.loading.set(false);
        },
      });
  }
}
