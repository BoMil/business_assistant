import { BreakpointObserver } from '@angular/cdk/layout';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  input,
  viewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatTableModule } from '@angular/material/table';
import { Router, RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { map } from 'rxjs';
import { LanguageService } from 'shared/core';
import { ClientDialog } from '../components/client-dialog';
import { BusinessApi } from '../../../core/business/business.api';
import { Client } from '../../../core/business/business.models';
import { filterClients } from '../../../core/business/clients';

const ALL_COLUMNS = ['name', 'phoneNumber', 'email', 'locationAddress'];
const NARROW_COLUMNS = ['name', 'phoneNumber'];

/** Full client list with client-side search in the `q` query param. */
@Component({
  selector: 'app-clients-list-page',
  imports: [
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatTableModule,
    RouterLink,
    TranslocoPipe,
  ],
  templateUrl: './clients-list-page.html',
  styleUrl: './clients-list-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export default class ClientsListPage {
  private readonly router = inject(Router);
  private readonly dialog = inject(MatDialog);
  private readonly language = inject(LanguageService);

  readonly q = input<string>();

  protected readonly clients = inject(BusinessApi).clientsResource();
  protected readonly columns = toSignal(
    inject(BreakpointObserver)
      .observe('(max-width: 719.98px)')
      .pipe(map((state) => (state.matches ? NARROW_COLUMNS : ALL_COLUMNS))),
    { initialValue: ALL_COLUMNS },
  );
  protected readonly rows = computed(() =>
    filterClients(
      this.clients.hasValue() ? this.clients.value() : [],
      this.q(),
      this.language.active(),
    ),
  );

  private readonly searchInput = viewChild.required<ElementRef<HTMLInputElement>>('searchInput');

  constructor() {
    // The box follows the URL (reload, back/forward), but never overwrites what the user is typing.
    effect(() => {
      const input = this.searchInput().nativeElement;
      const q = this.q() ?? '';
      if (input !== input.ownerDocument.activeElement && input.value.trim() !== q) input.value = q;
    });
  }

  protected search(q: string): void {
    void this.router.navigate([], {
      queryParams: { q: q.trim() || null },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  }

  protected open(client: Client): void {
    void this.router.navigate(['/clients', client.id]);
  }

  protected add(): void {
    this.dialog
      .open(ClientDialog, { data: null, width: '640px', maxWidth: '95vw' })
      .afterClosed()
      .subscribe((added?: boolean) => added && this.clients.reload());
  }
}
