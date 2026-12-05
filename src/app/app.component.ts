import { ChangeDetectorRef, Component, ElementRef, HostListener, inject, ViewChild } from '@angular/core';
import { CardFaceComponent, type Card, type Suit } from './card-face.component';
interface Foundation { suit: Suit; cards: Card[]; }
interface GameSnapshot {
  columns: Card[][];
  foundations: Foundation[];
  stock: Card[];
  waste: Card[];
  recycleCount: number;
}

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CardFaceComponent],
  template: `
    <main class="game-shell" #gameShell>
      <header class="topbar">
        <a class="brand" href="#" aria-label="Acht x Acht Startseite"><span class="brand-mark">8</span><span>ACHT <i>×</i> ACHT</span></a>
        <span class="edition"></span>
        <button class="icon-button undo-button" type="button" title="Letzten Zug rückgängig machen" aria-label="Letzten Zug rückgängig machen" (click)="undo()" [disabled]="!canUndo || autoPlaying">↶</button>
        <button class="icon-button redo-button" type="button" title="Rückgängig gemachten Zug wiederherstellen" aria-label="Rückgängig gemachten Zug wiederherstellen" (click)="redo()" [disabled]="!canRedo || autoPlaying">↷</button>
        <div class="score"><span>ABGELEGT</span><strong>{{ movedCount }}<small> / 104</small></strong></div>
        <button class="icon-button fullscreen-button" type="button" [attr.title]="isFullscreen ? 'Vollbild verlassen' : 'Vollbildmodus'" [attr.aria-label]="isFullscreen ? 'Vollbild verlassen' : 'Vollbildmodus aktivieren'" (click)="toggleFullscreen()">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 3H3v5M16 3h5v5M21 16v5h-5M8 21H3v-5" /></svg>
        </button>
        <button class="icon-button" type="button" title="Neues Spiel" aria-label="Neues Spiel" (click)="newGame()">↻</button>
      </header>

      <section class="play-area" aria-label="Spielfeld">
        <div class="game-layout">
          <div class="game-board">
            <div class="foundation-row">
              @for (pile of foundations; track $index) {
                <button class="card foundation-slot" [class.red]="isRed(pile.suit)" [class.has-card]="pile.cards.length > 0"
                  type="button" [disabled]="autoPlaying" (click)="placeOnFoundation(pile)" (dragover)="allowDrop($event)" (drop)="dropOnFoundation(pile, $event)" [attr.aria-label]="'Ablage ' + pile.suit + (pile.cards.length ? ', oberste Karte ' + cardName(top(pile.cards)) : ', leer')">
                  @if (pile.cards.length) { <span class="corner top"><b>{{ rankLabel(top(pile.cards).rank) }}</b><i>{{ pile.suit }}</i></span><app-card-face [card]="top(pile.cards)" /><span class="corner bottom"><b>{{ rankLabel(top(pile.cards).rank) }}</b><i>{{ pile.suit }}</i></span> }
                  @else { <span class="empty-suit">{{ pile.suit }}</span> }
                </button>
              }
            </div>
            <div class="tableau" role="group" aria-label="Acht Spalten mit je acht Karten">
              @for (column of columns; track $index; let col = $index) {
                <div class="column" (dragover)="allowDrop($event)" (drop)="dropOnColumn(col, $event)" [attr.aria-label]="'Spalte ' + (col + 1)">
                  @if (column.length === 0) {
                    <button class="empty-column" type="button" [disabled]="autoPlaying" (click)="dropOnEmpty(col)" aria-label="Leere Spalte"></button>
                  }
                  @for (card of column; track card.id; let row = $index) {
                    <button class="card tableau-card" [class.red]="isRed(card.suit)" [class.available]="canSelectRun(col, row)" [class.selected]="selectedSource === 'column-' + col && selectedStart === row"
                      type="button" [draggable]="canSelectRun(col, row) && !autoPlaying" (click)="selectColumn(col, row)" (dblclick)="autoMoveFromColumn(col, row)" (dragstart)="startDragFromColumn(col, row, $event)" (dragend)="finishDrag()" [disabled]="!canSelectRun(col, row) || autoPlaying"
                      [style.z-index]="row + 1" [attr.data-card-id]="card.id" [attr.aria-label]="cardName(card) + (canSelectRun(col, row) ? ', bewegbar' : ', verdeckt durch Karten')">
                      <span class="corner top"><b>{{ rankLabel(card.rank) }}</b><i>{{ card.suit }}</i></span><app-card-face [card]="card" /><span class="corner bottom"><b>{{ rankLabel(card.rank) }}</b><i>{{ card.suit }}</i></span>
                    </button>
                  }
                </div>
              }
            </div>
          </div>
          <aside class="side-piles" aria-label="Nachzieh- und Aufdeckstapel">
            <div class="stock-group">
              <div class="stock-stack" [class.has-stock]="stock.length > 1">
                <button class="card stock-card" type="button" (click)="draw()" [disabled]="autoPlaying || (stock.length === 0 && (waste.length === 0 || recycleCount >= 2))" aria-label="Karte nachziehen oder Abwurfstapel umdrehen">
                  @if (stock.length) { <span class="back-pattern"><b>8</b></span><span class="stock-count">{{ stock.length }}</span> }
                  @else { <span class="empty-caption">{{ waste.length && recycleCount < 2 ? 'UMDREHEN' : 'FERTIG' }}</span> }
                </button>
              </div>
              <span class="hint">DURCHGANG {{ recycleCount + 1 }} / 3</span>
            </div>
            <div class="waste-group">
              <div class="waste-stack" [class.has-discard]="waste.length > 1">
                <button class="card waste-card" type="button" [draggable]="waste.length > 0 && !autoPlaying" [class.red]="visibleWaste && isRed(visibleWaste.suit)" [class.empty-pile]="waste.length === 0" [class.selected]="selectedSource === 'waste'" [disabled]="waste.length === 0 || autoPlaying"
                  (click)="selectWaste()" (dblclick)="autoMoveWaste()" (dragstart)="startDragWaste($event)" (dragend)="finishDrag()" aria-label="Oberste Abwurfkarte auswählen oder per Doppelklick ablegen">
                  @if (visibleWaste; as card) { <span class="corner top"><b>{{ rankLabel(card.rank) }}</b><i>{{ card.suit }}</i></span><app-card-face [card]="card" /><span class="corner bottom"><b>{{ rankLabel(card.rank) }}</b><i>{{ card.suit }}</i></span><span class="waste-count">{{ waste.length }}</span> }
                </button>
              </div>
            </div>
          </aside>
        </div>
      </section>

      <footer class="footer"><span></span><button type="button" (click)="showRules = !showRules">{{ showRules ? 'REGELN SCHLIESSEN −' : 'SPIELREGELN +' }}</button></footer>
      @if (showRules) {
        <section class="rules"><h2>So funktioniert’s</h2><p>Alle Karten aus zwei Kartenspielen werden gemischt. 64 Karten liegen offen in acht Spalten; die übrigen 40 ziehst du einzeln nach. Die gezogenen Karten bilden einen Abwurfstapel: Wird seine oberste Karte gespielt, kommt die darunterliegende wieder zum Vorschein. Ist der Nachziehstapel leer, klicke darauf, um den Abwurfstapel in derselben Reihenfolge erneut durchzuziehen. Insgesamt sind drei Durchgänge möglich, der Abwurfstapel kann also zweimal umgedreht werden.</p><p>Karten und passende Folgen kannst du per Drag-and-drop ziehen oder durch Anklicken umlegen. In jeder Folge wechseln sich rote und schwarze Karten ab; der Rang sinkt jeweils um eins. Die unterste Karte der Folge muss auf die unterste Karte der Zielspalte passen: andere Kartenfarbe, genau ein Rang höher. Auf eine leere Spalte darf jede Karte samt passender Folge gelegt werden.</p><p>Auf den Ablagestapeln wird je Kartenzeichen — Pik, Herz, Karo oder Kreuz — vom Ass bis zum König aufgebaut. Asse werden automatisch abgelegt; sobald alle Karten der niedrigeren Ränge auf den Ablagestapeln liegen, folgen auch die freigespielten höheren Ränge automatisch. Ein Doppelklick legt eine Karte direkt ab, wenn sie passt. Schaffst du alle 104 Karten?</p></section>
      }
    </main>
  `,
  styleUrl: './app.component.css'
})
export class AppComponent {
  private readonly cdr = inject(ChangeDetectorRef);
  @ViewChild('gameShell') private gameShellRef?: ElementRef<HTMLElement>;
  readonly suits: Suit[] = ['♠', '♥', '♦', '♣'];
  columns: Card[][] = [];
  foundations: Foundation[] = [];
  stock: Card[] = [];
  waste: Card[] = [];
  recycleCount = 0;
  selectedSource: string | null = null;
  selectedStart: number | null = null;
  private history: GameSnapshot[] = [];
  private redoHistory: GameSnapshot[] = [];
  private dragImage: HTMLElement | null = null;
  autoPlaying = false;
  isFullscreen = false;
  private autoRunId = 0;
  message = 'Wähle eine bewegliche Karte oder Folge aus einer Spalte.';
  showRules = false;
  won = false;

  constructor() { this.newGame(); }

  get movedCount(): number { return this.foundations.reduce((sum, pile) => sum + pile.cards.length, 0); }
  get visibleWaste(): Card | null { return this.waste.at(-1) ?? null; }
  get canUndo(): boolean { return this.history.length > 0; }
  get canRedo(): boolean { return this.redoHistory.length > 0; }

  toggleFullscreen(): void {
    const element = this.gameShellRef?.nativeElement;
    const request = document.fullscreenElement ? document.exitFullscreen() : element?.requestFullscreen();
    if (!request) {
      this.message = 'Der Vollbildmodus wird von diesem Browser nicht unterstützt.';
      return;
    }
    void request.catch(() => {
      this.message = 'Der Vollbildmodus konnte nicht gestartet werden.';
      this.cdr.markForCheck();
    });
  }

  @HostListener('document:fullscreenchange')
  onFullscreenChange(): void {
    this.isFullscreen = document.fullscreenElement === this.gameShellRef?.nativeElement;
    this.cdr.markForCheck();
  }

  newGame(): void {
    this.autoRunId++;
    this.autoPlaying = false;
    const deck: Card[] = [];
    let id = 0;
    for (let deckNo = 0; deckNo < 2; deckNo++) for (const suit of this.suits) for (let rank = 1; rank <= 13; rank++) deck.push({ id: id++, rank, suit });
    for (let i = deck.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [deck[i], deck[j]] = [deck[j], deck[i]]; }
    this.columns = Array.from({ length: 8 }, (_, col) => deck.slice(col * 8, col * 8 + 8));
    this.stock = deck.slice(64);
    this.foundations = this.suits.flatMap(suit => [{ suit, cards: [] as Card[] }, { suit, cards: [] as Card[] }]);
    this.waste = []; this.recycleCount = 0; this.history = []; this.redoHistory = []; this.selectedSource = null; this.selectedStart = null; this.won = false;
    this.message = 'Wähle eine bewegliche Karte oder Folge aus einer Spalte.';
    void this.settleAutomaticCards();
  }

  draw(): void {
    this.selectedSource = null; this.selectedStart = null;
    if (!this.stock.length) {
      if (!this.waste.length) { this.message = 'Nachzieh- und Abwurfstapel sind leer.'; return; }
      if (this.recycleCount >= 2) { this.message = 'Alle drei Durchgänge sind aufgebraucht.'; return; }
      this.saveHistory();
      const count = this.waste.length;
      this.stock = this.waste.splice(0).reverse();
      this.recycleCount++;
      this.message = `Abwurfstapel ohne Reihenfolgewechsel zurückgelegt. ${count} Karten liegen im ${this.recycleCount + 1}. Durchgang bereit.`;
      return;
    }
    this.saveHistory();
    const card = this.stock.pop();
    if (card) this.waste.push(card);
    this.message = card ? `${this.cardName(card)} aufgedeckt. Lege sie passend ab.` : '';
    void this.settleAutomaticCards();
  }

  undo(): void {
    if (this.autoPlaying) return;
    const snapshot = this.history.pop();
    if (!snapshot) { this.message = 'Es gibt keinen Zug zum Rückgängigmachen.'; return; }
    this.redoHistory.push(this.captureSnapshot());
    this.restoreSnapshot(snapshot);
    this.message = 'Letzten Spielzug rückgängig gemacht.';
  }

  redo(): void {
    if (this.autoPlaying) return;
    const snapshot = this.redoHistory.pop();
    if (!snapshot) { this.message = 'Es gibt keinen Zug zum Wiederherstellen.'; return; }
    this.history.push(this.captureSnapshot());
    this.restoreSnapshot(snapshot);
    this.message = 'Spielzug wiederhergestellt.';
  }

  private restoreSnapshot(snapshot: GameSnapshot): void {
    this.columns = snapshot.columns.map(column => [...column]);
    this.foundations = snapshot.foundations.map(pile => ({ suit: pile.suit, cards: [...pile.cards] }));
    this.stock = [...snapshot.stock];
    this.waste = [...snapshot.waste];
    this.recycleCount = snapshot.recycleCount;
    this.selectedSource = null;
    this.selectedStart = null;
    this.won = this.movedCount === 104;
  }

  private saveHistory(): void {
    this.history.push(this.captureSnapshot());
    this.redoHistory = [];
  }

  private captureSnapshot(): GameSnapshot {
    return {
      columns: this.columns.map(column => [...column]),
      foundations: this.foundations.map(pile => ({ suit: pile.suit, cards: [...pile.cards] })),
      stock: [...this.stock],
      waste: [...this.waste],
      recycleCount: this.recycleCount
    };
  }

  selectWaste(): void {
    const card = this.visibleWaste;
    if (!card) return;
    if (this.selectedSource === 'waste') { this.selectedSource = null; this.selectedStart = null; this.message = 'Auswahl aufgehoben.'; return; }
    this.selectedSource = 'waste'; this.selectedStart = null; this.message = `${this.cardName(card)} ausgewählt. Lege sie passend auf eine Spalte oder Ablage.`;
  }

  startDragWaste(event: DragEvent): void {
    if (!this.visibleWaste) { event.preventDefault(); return; }
    this.selectedSource = 'waste'; this.selectedStart = null;
    this.setDragData(event);
  }

  startDragFromColumn(col: number, row: number, event: DragEvent): void {
    if (!this.canSelectRun(col, row)) { event.preventDefault(); return; }
    this.selectedSource = `column-${col}`;
    this.selectedStart = row;
    this.setDragData(event);
    const run = this.columns[col].slice(row);
    if (run.length > 1) this.setStackDragImage(run, event);
  }

  private setStackDragImage(run: Card[], event: DragEvent): void {
    this.clearDragImage();
    const sourceColumn = (event.currentTarget as HTMLElement | null)?.parentElement;
    if (!sourceColumn || !event.dataTransfer) return;
    const sourceCards = run.map(card => sourceColumn.querySelector<HTMLElement>(`[data-card-id="${card.id}"]`));
    const firstRect = sourceCards[0]?.getBoundingClientRect();
    if (!firstRect) return;
    const step = sourceCards[1] ? sourceCards[1].getBoundingClientRect().top - firstRect.top : 29;
    const ghost = document.createElement('div');
    ghost.setAttribute('aria-hidden', 'true');
    Object.assign(ghost.style, {
      position: 'fixed',
      left: '-10000px',
      top: '0',
      width: `${firstRect.width}px`,
      height: `${firstRect.height + (run.length - 1) * step}px`,
      pointerEvents: 'none'
    });
    run.forEach((card, index) => {
      const sourceCard = sourceCards[index];
      if (!sourceCard) return;
      const clone = sourceCard.cloneNode(true) as HTMLElement;
      clone.classList.remove('selected');
      Object.assign(clone.style, {
        position: 'absolute',
        left: '0',
        top: `${index * step}px`,
        width: `${firstRect.width}px`,
        height: `${firstRect.height}px`,
        zIndex: String(index + 1),
        transform: 'none'
      });
      ghost.appendChild(clone);
    });
    document.body.appendChild(ghost);
    this.dragImage = ghost;
    event.dataTransfer.setDragImage(ghost, firstRect.width / 2, step / 2);
  }

  private clearDragImage(): void {
    this.dragImage?.remove();
    this.dragImage = null;
  }

  private setDragData(event: DragEvent): void {
    if (event.dataTransfer) {
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('text/plain', 'acht-x-acht');
    }
  }

  allowDrop(event: DragEvent): void {
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
  }

  dropOnFoundation(pile: Foundation, event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    if (this.selectedSource) this.placeOnFoundation(pile);
  }

  dropOnColumn(col: number, event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    if (!this.selectedSource) return;
    if (this.columns[col].length === 0) this.dropOnEmpty(col);
    else this.moveToColumn(col);
  }

  finishDrag(): void {
    this.clearDragImage();
    if (this.selectedSource) {
      this.selectedSource = null;
      this.selectedStart = null;
    }
  }

  selectColumn(col: number, row: number): void {
    if (!this.canSelectRun(col, row)) return;
    const source = `column-${col}`;
    if (this.selectedSource === source && this.selectedStart === row) { this.selectedSource = null; this.selectedStart = null; this.message = 'Auswahl aufgehoben.'; return; }
    if (this.selectedSource && this.selectedSource !== source && row === this.columns[col].length - 1) { this.moveToColumn(col); return; }
    this.selectedSource = source; this.selectedStart = row;
    const runLength = this.columns[col].length - row;
    this.message = `${this.cardName(this.columns[col][row])}${runLength > 1 ? ` und ${runLength - 1} weitere Karten` : ''} ausgewählt. Lege passend auf eine Spalte oder Ablage.`;
  }

  canSelectRun(col: number, row: number): boolean {
    const column = this.columns[col];
    if (!column || row < 0 || row >= column.length) return false;
    for (let index = row; index < column.length - 1; index++) {
      const upper = column[index];
      const lower = column[index + 1];
      if (this.isRed(upper.suit) === this.isRed(lower.suit) || upper.rank !== lower.rank + 1) return false;
    }
    return true;
  }

  dropOnEmpty(col: number): void {
    if (!this.selectedSource) { this.message = 'Wähle zuerst eine spielbare Karte.'; return; }
    const run = this.selectedRun();
    if (!run.length) { this.selectedSource = null; this.selectedStart = null; return; }
    this.saveHistory();
    this.removeSelectedCards();
    this.columns[col].push(...run);
    this.selectedSource = null; this.selectedStart = null;
    this.message = `${run.length} ${run.length === 1 ? 'Karte' : 'Karten'} auf leere Spalte gelegt.`;
    void this.settleAutomaticCards();
  }

  private moveToColumn(col: number): void {
    const run = this.selectedRun();
    const card = run[0];
    const target = this.columns[col].at(-1);
    if (!card) { this.selectedSource = null; this.selectedStart = null; return; }
    if (!target || this.isRed(target.suit) === this.isRed(card.suit) || card.rank !== target.rank - 1) {
      this.message = `${this.cardName(card)} passt nicht. Lege sie auf die andere Kartenfarbe, einen Rang höher.`; return;
    }
    this.saveHistory();
    this.removeSelectedCards();
    this.columns[col].push(...run);
    this.selectedSource = null; this.selectedStart = null;
    this.message = `${run.length} ${run.length === 1 ? 'Karte' : 'Karten'} passend angelegt.`;
    void this.settleAutomaticCards();
  }

  private selectedRun(): Card[] {
    if (this.selectedSource === 'waste') return this.visibleWaste ? [this.visibleWaste] : [];
    if (!this.selectedSource?.startsWith('column-')) return [];
    const column = this.columns[Number(this.selectedSource.slice(7))];
    return column && this.selectedStart !== null ? column.slice(this.selectedStart) : [];
  }

  private removeSelectedCards(): void {
    if (this.selectedSource === 'waste') this.waste.pop();
    else if (this.selectedSource?.startsWith('column-') && this.selectedStart !== null) this.columns[Number(this.selectedSource.slice(7))].splice(this.selectedStart);
  }

  placeOnFoundation(pile: Foundation): void {
    if (!this.selectedSource) { this.message = 'Wähle zuerst eine spielbare Karte.'; return; }
    const run = this.selectedRun();
    const card = run[0];
    if (!card) { this.selectedSource = null; this.selectedStart = null; return; }
    if (run.length > 1) { this.message = 'Auf die Ablage kann nur eine einzelne Karte gelegt werden.'; return; }
    const nextRank = (pile.cards.at(-1)?.rank ?? 0) + 1;
    if (pile.suit !== card.suit || pile.cards.length >= 13 || card.rank !== nextRank) {
      this.message = `${this.cardName(card)} passt hier nicht. Lege nach Farbe vom Ass aufwärts.`; return;
    }
    this.saveHistory();
    pile.cards.push(card);
    this.removeSelectedCards();
    this.selectedSource = null; this.selectedStart = null;
    this.won = this.movedCount === 104;
    this.message = this.won ? 'Gewonnen! Alle 104 Karten sind ordentlich abgelegt.' : `${this.cardName(card)} abgelegt. Weiter so.`;
    void this.settleAutomaticCards();
  }

  autoMoveWaste(): void {
    if (this.visibleWaste) this.autoMoveSingleCard(this.visibleWaste, 'waste');
  }

  autoMoveFromColumn(col: number, row: number): void {
    const column = this.columns[col];
    if (row !== column.length - 1) return;
    const card = column[row];
    if (card) this.autoMoveSingleCard(card, `column-${col}`);
  }

  private autoMoveSingleCard(card: Card, source: string): void {
    const pile = this.foundations.find(candidate => candidate.suit === card.suit
      && candidate.cards.length < 13
      && (candidate.cards.at(-1)?.rank ?? 0) + 1 === card.rank);
    if (!pile) {
      this.message = `${this.cardName(card)} kann aktuell nicht auf einen Ablagestapel gelegt werden.`;
      return;
    }
    this.saveHistory();
    pile.cards.push(card);
    if (source === 'waste') this.waste.pop();
    else this.columns[Number(source.slice(7))].pop();
    this.selectedSource = null;
    this.selectedStart = null;
    this.won = this.movedCount === 104;
    this.message = this.won ? 'Gewonnen! Alle 104 Karten sind ordentlich abgelegt.' : `${this.cardName(card)} automatisch abgelegt.`;
    void this.settleAutomaticCards();
  }

  private async settleAutomaticCards(): Promise<void> {
    const runId = ++this.autoRunId;
    this.autoPlaying = true;
    this.cdr.markForCheck();
    let autoCount = 0;
    try {
      while (true) {
        if (runId !== this.autoRunId) return;
        let candidate: { card: Card; column: number } | { card: Card; column: null } | null = null;
        for (let column = 0; column < this.columns.length; column++) {
          const card = this.columns[column].at(-1);
          if (card && this.canAutoPlay(card)) { candidate = { card, column }; break; }
        }
        if (!candidate && this.visibleWaste && this.canAutoPlay(this.visibleWaste)) {
          candidate = { card: this.visibleWaste, column: null };
        }
        if (!candidate) break;
        if (autoCount > 0) await new Promise<void>(resolve => setTimeout(resolve, 250));
        if (runId !== this.autoRunId) return;
        const foundation = this.foundationFor(candidate.card);
        if (!foundation) continue;
        foundation.cards.push(candidate.card);
        if (candidate.column === null) this.waste.pop();
        else this.columns[candidate.column].pop();
        autoCount++;
        this.message = `${this.cardName(candidate.card)} automatisch abgelegt.`;
        this.cdr.markForCheck();
      }
      this.won = this.movedCount === 104;
      if (autoCount > 0) this.message = this.won
        ? 'Gewonnen! Alle 104 Karten sind ordentlich abgelegt.'
        : `${autoCount} ${autoCount === 1 ? 'Karte wurde' : 'Karten wurden'} automatisch abgelegt.`;
    } finally {
      if (runId === this.autoRunId) {
        this.autoPlaying = false;
        this.cdr.markForCheck();
      }
    }
  }

  private canAutoPlay(card: Card): boolean {
    const lowerCardsRemain = this.columns.some(column => column.some(other => other.rank < card.rank))
      || this.stock.some(other => other.rank < card.rank)
      || this.waste.some(other => other.rank < card.rank);
    return !lowerCardsRemain && this.foundationFor(card) !== null;
  }

  private foundationFor(card: Card): Foundation | null {
    return this.foundations.find(pile => pile.suit === card.suit
      && pile.cards.length < 13
      && (pile.cards.at(-1)?.rank ?? 0) + 1 === card.rank) ?? null;
  }

  isRed(suit: Suit): boolean { return suit === '♥' || suit === '♦'; }
  rankLabel(rank: number): string { return ({ 1: 'A', 11: 'B', 12: 'D', 13: 'K' } as Record<number, string>)[rank] ?? String(rank); }
  cardName(card: Card | undefined | null): string { return card ? `${this.rankLabel(card.rank)}${card.suit}` : ''; }
  top(cards: Card[]): Card { return cards[cards.length - 1]; }
}
