import { Component, Input } from '@angular/core';

export type Suit = '♠' | '♥' | '♦' | '♣';
export interface Card { id: number; rank: number; suit: Suit; }

interface PipPosition { x: number; y: number; flip: boolean; }

const makePips = (coords: Array<[number, number]>): PipPosition[] => coords.map(([x, y]) => ({ x, y, flip: y > 50 }));
const PIPS: Record<number, PipPosition[]> = {
  2: makePips([[50, 34], [50, 66]]),
  3: makePips([[50, 32], [50, 50], [50, 68]]),
  4: makePips([[29, 34], [71, 34], [29, 66], [71, 66]]),
  5: makePips([[29, 32], [71, 32], [50, 50], [29, 68], [71, 68]]),
  6: makePips([[29, 31], [71, 31], [29, 50], [71, 50], [29, 69], [71, 69]]),
  7: makePips([[29, 30], [71, 30], [29, 50], [50, 40], [71, 50], [29, 70], [71, 70]]),
  8: makePips([[29, 30], [71, 30], [29, 43], [71, 43], [29, 57], [71, 57], [29, 70], [71, 70]]),
  9: makePips([[29, 30], [50, 30], [71, 30], [29, 50], [50, 50], [71, 50], [29, 70], [50, 70], [71, 70]]),
  10: makePips([[29, 24], [71, 24], [29, 37], [71, 37], [29, 50], [71, 50], [29, 63], [71, 63], [29, 76], [71, 76]])
};

@Component({
  selector: 'app-card-face',
  standalone: true,
  template: `
    @if (card.rank >= 11) {
      <svg class="court-art" [class.jack]="card.rank === 11" [class.queen]="card.rank === 12" [class.king]="card.rank === 13"
        viewBox="0 0 78 119" aria-hidden="true" focusable="false">
        <rect class="art-frame" x="8" y="25" width="62" height="68" rx="8" />
        <text class="watermark" x="39" y="73" text-anchor="middle">{{ card.suit }}</text>
        <path class="hair" d="M25 51 Q23 35 39 34 Q55 35 53 52 L51 68 Q45 62 39 62 Q32 62 27 68 Z" />
        <path class="neck" d="M34 59 L44 59 L46 69 L32 69 Z" />
        <path class="robe" d="M18 94 Q21 73 32 68 L39 75 L46 68 Q58 73 60 94 Z" />
        <path class="robe-detail" d="M32 69 L39 78 L46 69 L43 94 L35 94 Z" />
        <ellipse class="face" cx="39" cy="50" rx="11" ry="14" />
        <path class="hair-line" d="M28 46 Q29 34 39 34 Q50 34 50 46 Q45 41 40 42 Q34 43 28 46 Z" />
        <path class="face-detail" d="M34 49 h2 M42 49 h2 M38 51 l-1 5 3 1" />
        @if (card.rank === 11) {
          <path class="crown" d="M29 37 Q25 28 27 22 Q32 25 35 31 Q38 24 39 20 Q44 25 44 31 Q49 25 52 23 Q54 31 49 38 Z" />
          <path class="crown-band" d="M29 35 Q39 39 50 35 L49 40 Q39 43 29 40 Z" />
          <path class="feather" d="M49 29 Q59 16 63 21 Q61 29 50 34" />
        } @else if (card.rank === 12) {
          <path class="crown" d="M27 36 L25 25 L33 31 L39 21 L45 31 L53 25 L51 37 Z" />
          <path class="crown-band" d="M28 35 Q39 39 51 35 L50 41 Q39 44 29 41 Z" />
          <circle class="jewel" cx="39" cy="32" r="2" />
        } @else {
          <path class="crown" d="M26 36 L24 23 L33 30 L39 18 L45 30 L54 23 L52 37 Z" />
          <path class="crown-band" d="M27 35 Q39 39 52 35 L51 42 Q39 45 28 42 Z" />
          <circle class="jewel" cx="39" cy="31" r="2" />
          <path class="moustache" d="M31 57 Q35 53 39 56 Q43 53 47 57 Q44 62 39 60 Q34 62 31 57 Z" />
        }
        <path class="shoulder-mark" d="M22 82 Q27 76 32 75 M56 82 Q51 76 46 75" />
      </svg>
    } @else if (card.rank === 1) {
      <span class="ace-pip">{{ card.suit }}</span>
    } @else {
      @for (pip of pips(card.rank); track $index) {
        <span class="pip" [class.compact]="card.rank >= 7" [class.ten]="card.rank === 10" [class.inverted]="pip.flip" [style.left.%]="pip.x" [style.top.%]="pip.y">{{ card.suit }}</span>
      }
    }
  `,
  styleUrl: './card-face.component.css'
})
export class CardFaceComponent {
  @Input({ required: true }) card!: Card;
  pips(rank: number): PipPosition[] { return PIPS[rank] ?? []; }
}
