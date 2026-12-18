import { Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, ParamMap, Params, Router } from '@angular/router';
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
import { OffersQuery } from './offers-query';

const PAGE_SIZE = 6;

/** Kolejność grup w filtrze umiejętności. Reszta katalogu zostaje na końcu. */
const SKILL_FILTER_ORDER = [
  'IT',
  'Analiza danych',
  'UX/UI',
  'Marketing',
  'Sprzedaż i obsługa klienta',
  'Zarządzanie projektami',
  'Języki obce',
];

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
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly query = inject(OffersQuery);
  private request?: Subscription;
  /** Filtry odpowiadające aktualnemu adresowi (do wykrycia, czy zmiana filtra zmieni adres). */
  private urlKey = '';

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

  /** Grupy w kolejności kategorii, a w grupie alfabetycznie. */
  protected readonly skillGroups = computed(() => {
    const byCategory = new Map<string, SkillDto[]>();
    for (const skill of this.visibleSkills()) {
      const list = byCategory.get(skill.categoryId) ?? [];
      list.push(skill);
      byCategory.set(skill.categoryId, list);
    }
    return this.categories()
      .map((category) => ({
        category,
        skills: (byCategory.get(category.categoryId) ?? []).sort((a, b) => a.name.localeCompare(b.name, 'pl')),
      }))
      .filter((group) => group.skills.length > 0)
      .sort((a, b) => skillFilterRank(a.category.name) - skillFilterRank(b.category.name));
  });

  /** Kolor przycisku filtra. Nieznana kategoria zostaje przy dotychczasowym błękicie. */
  protected skillTone(name: string): string {
    switch (name) {
      case 'IT': return 'it';
      case 'Analiza danych': return 'data';
      case 'UX/UI': return 'ux';
      case 'Marketing': return 'marketing';
      case 'Sprzedaż i obsługa klienta': return 'sales';
      case 'Zarządzanie projektami': return 'projects';
      default: return 'lang';
    }
  }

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
    // Filtry żyją w adresie (?q=…&category=…&page=…): lista odtwarza je po powrocie ze szczegółów oferty.
    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      this.restore(params);
      this.load();
    });
    // Słowniki są tylko dodatkiem do filtrów - ich błąd nie blokuje listy ofert.
    forkJoin([this.dictionaries.categories(), this.dictionaries.skills()]).subscribe({
      next: ([categories, skills]) => {
        this.categories.set(categories);
        this.allSkills.set(skills);
      },
      error: () => undefined,
    });
  }

  /** Zmiana filtra: wraca na pierwszą stronę i pobiera ofertę od nowa. */
  protected apply(): void {
    this.page.set(1);
    this.pushUrl();
  }

  /** Filtry jako parametry adresu (puste wartości pomijamy). */
  private toParams(): Params {
    const skills = this.skillIds();
    return {
      q: this.search().trim() || null,
      city: this.city().trim() || null,
      category: this.categoryId() || null,
      mode: this.workMode() || null,
      dimension: this.workDimension() || null,
      skills: skills.length > 0 ? skills.join(',') : null,
      page: this.page() > 1 ? this.page() : null,
    };
  }

  /** Odtwarza filtry z adresu (np. po powrocie ze szczegółów oferty). */
  private restore(params: ParamMap): void {
    this.search.set(params.get('q') ?? '');
    this.city.set(params.get('city') ?? '');
    this.categoryId.set(params.get('category') ?? '');
    const mode = params.get('mode') as WorkMode | null;
    this.workMode.set(mode && mode in WORK_MODE_LABELS ? mode : '');
    const dimension = params.get('dimension') as WorkDimension | null;
    this.workDimension.set(dimension && dimension in WORK_DIMENSION_LABELS ? dimension : '');
    this.skillIds.set((params.get('skills') ?? '').split(',').filter(Boolean));
    this.page.set(Math.max(1, Math.floor(Number(params.get('page'))) || 1));
    this.urlKey = JSON.stringify(this.toParams());
    this.query.params.set(this.ownParams());
  }

  private ownParams(): Params {
    return Object.fromEntries(Object.entries(this.toParams()).filter(([, v]) => v !== null));
  }

  /**
   * Zapisuje filtry w adresie (bez nowego wpisu w historii); zmiana adresu uruchamia ponowne
   * pobranie ofert. Gdy adres się nie zmienia (np. ponowne „Szukaj"), odświeżamy listę od razu.
   * Pozostałe parametry (np. ?mock=…) zostają.
   */
  private pushUrl(): void {
    const key = JSON.stringify(this.toParams());
    if (key === this.urlKey) {
      this.load();
      return;
    }
    void this.router.navigate([], { queryParams: this.toParams(), queryParamsHandling: 'merge', replaceUrl: true });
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
    this.pushUrl();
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

function skillFilterRank(name: string): number {
  const index = SKILL_FILTER_ORDER.indexOf(name);
  return index === -1 ? SKILL_FILTER_ORDER.length : index;
}
