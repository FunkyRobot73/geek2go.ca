import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { SeoService } from '../../services/seo.service';

export interface SkaterEntry {
  id: number;
  name: string;
  number: number | null;
  pos: string;
  gp: number;
  g: number;
  a: number;
  pts: number;
}

export interface GoalieEntry {
  id: number;
  name: string;
  number: number | null;
  pos: string;
  gp: number;
  w: number;
  l: number;
  otl: number;
  gaa: number | null;
  svPct: number | null;
  so: number;
}

export interface SeriesLogEntry {
  round: string;
  opponent: string;
  opponentAbbrev: string;
  torWins: number;
  oppWins: number;
  won: boolean;
}

export interface LeafsSeason {
  seasonId: number;
  label: string;
  endYear: number;
  isCurrent: boolean;
  isLockout: boolean;
  overallRank: number | null;
  totalTeams: number | null;
  divisionName: string | null;
  divisionRank: number | null;
  conferenceName: string | null;
  conferenceRank: number | null;
  record: {
    gp: number;
    w: number;
    l: number;
    t: number | null;
    otl: number | null;
    pts: number;
    gf: number;
    ga: number;
  } | null;
  madePlayoffs: boolean;
  playoffStatus: string;
  eliminatedRound: string | null;
  eliminatedBy: string | null;
  eliminatedByAbbrev: string | null;
  seriesScore: string | null;
  seriesLog: SeriesLogEntry[];
  stanleyCupWinner?: string | null;
  forwards: SkaterEntry[];
  defensemen: SkaterEntry[];
  goalies: GoalieEntry[];
}

export interface LeafsDataset {
  generatedAt: string;
  minGamesPlayed: number;
  seasons: LeafsSeason[];
}

export interface PlayerSearchMatch {
  season: LeafsSeason;
  role: 'Forward' | 'Defenseman' | 'Goalie';
  number: number | null;
  name: string;
  pos: string;
  gp: number;
  summary: string;
}

@Component({
  selector: 'app-maple-leafs',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './maple-leafs.component.html',
  styleUrls: ['./maple-leafs.component.scss']
})
export class MapleLeafsComponent implements OnInit, OnDestroy {
  loading = true;
  error: string | null = null;
  seasons: LeafsSeason[] = [];
  selectedSeason: LeafsSeason | null = null;

  searchQuery = '';
  selectedEra = 'all';
  playoffFilter: 'all' | 'made' | 'missed' = 'all';

  // AI Cup Bye Simulator state
  simState: 'idle' | 'running' | 'done' = 'idle';
  simProgress = 0;
  simStepIndex = 0;
  simSamples = 0;
  simLossCount = 9990;
  simExcuse = '';
  private simTimer: ReturnType<typeof setInterval> | null = null;

  readonly simMessages = [
    'Initializing quantum playoff matrix...',
    'Running Monte Carlo series & xG models...',
    'Calibrating post-1967 curse coefficients...',
    'Finalizing Stanley Cup Final probability...'
  ];

  readonly eras = [
    { id: 'all', label: 'All Eras' },
    { id: '2020s', label: '2020s' },
    { id: '2010s', label: '2010s' },
    { id: '2000s', label: '2000s' },
    { id: '1990s', label: '1990s' },
    { id: '1980s', label: '1980s' },
    { id: '1967-79', label: '1967–79' },
  ];

  readonly yearsSinceCup = new Date().getFullYear() - 1967;

  constructor(private http: HttpClient, private seo: SeoService) {}

  ngOnInit(): void {
    this.seo.setPage({
      title: 'Toronto Maple Leafs Since 1967',
      description: 'Every Toronto Maple Leafs season since 1967: overall NHL finish, playoff results, elimination details, and core player rosters.',
      path: '/maple-leafs'
    });

    this.http.get<LeafsDataset>('assets/data/leafs-rosters.json').subscribe({
      next: (data) => {
        this.seasons = data.seasons || [];
        // Default to the most recent completed season (or first season with roster)
        this.selectedSeason =
          this.seasons.find(s => !s.isCurrent && !s.isLockout) ||
          this.seasons[0] ||
          null;
        this.loading = false;
      },
      error: (err) => {
        console.error('Failed to load Leafs rosters:', err);
        this.error = 'Unable to load Toronto Maple Leafs season data.';
        this.loading = false;
      }
    });
  }

  get completedSeasons(): LeafsSeason[] {
    return this.seasons.filter(s => !s.isCurrent && !s.isLockout);
  }

  get playoffAppearances(): number {
    return this.completedSeasons.filter(s => s.madePlayoffs).length;
  }

  get missedPlayoffsCount(): number {
    return this.completedSeasons.filter(s => !s.madePlayoffs).length;
  }

  get filteredSeasons(): LeafsSeason[] {
    return this.seasons.filter(s => {
      if (this.selectedEra !== 'all') {
        const startYear = Math.floor(s.seasonId / 10000);
        if (this.selectedEra === '1967-79' && (startYear < 1967 || startYear > 1979)) return false;
        if (this.selectedEra === '1980s' && (startYear < 1980 || startYear > 1989)) return false;
        if (this.selectedEra === '1990s' && (startYear < 1990 || startYear > 1999)) return false;
        if (this.selectedEra === '2000s' && (startYear < 2000 || startYear > 2009)) return false;
        if (this.selectedEra === '2010s' && (startYear < 2010 || startYear > 2019)) return false;
        if (this.selectedEra === '2020s' && startYear < 2020) return false;
      }
      if (this.playoffFilter === 'made' && !s.madePlayoffs) return false;
      if (this.playoffFilter === 'missed' && (s.madePlayoffs || s.isLockout || s.isCurrent)) return false;
      return true;
    });
  }

  get isSearching(): boolean {
    const q = this.searchQuery.trim();
    return q.length >= 2 || /^#?\d+$/.test(q);
  }

  get playerSearchMatches(): PlayerSearchMatch[] {
    const q = this.searchQuery.trim().toLowerCase();
    if (!this.isSearching) return [];

    const isNumberQuery = /^#?\d+$/.test(q);
    const numTarget = isNumberQuery ? Number(q.replace('#', '')) : null;
    const matches: PlayerSearchMatch[] = [];

    for (const season of this.seasons) {
      for (const f of season.forwards) {
        if (this.matchesPlayer(f.name, f.number, q, numTarget)) {
          matches.push({
            season,
            role: 'Forward',
            number: f.number,
            name: f.name,
            pos: f.pos,
            gp: f.gp,
            summary: `${f.g}G, ${f.a}A, ${f.pts} PTS`
          });
        }
      }
      for (const d of season.defensemen) {
        if (this.matchesPlayer(d.name, d.number, q, numTarget)) {
          matches.push({
            season,
            role: 'Defenseman',
            number: d.number,
            name: d.name,
            pos: d.pos,
            gp: d.gp,
            summary: `${d.g}G, ${d.a}A, ${d.pts} PTS`
          });
        }
      }
      for (const g of season.goalies) {
        if (this.matchesPlayer(g.name, g.number, q, numTarget)) {
          matches.push({
            season,
            role: 'Goalie',
            number: g.number,
            name: g.name,
            pos: 'G',
            gp: g.gp,
            summary: `${g.w}-${g.l}-${g.otl}, ${g.gaa ?? '-'} GAA`
          });
        }
      }
    }
    return matches;
  }

  private matchesPlayer(name: string, num: number | null, q: string, numTarget: number | null): boolean {
    if (numTarget !== null) {
      return num === numTarget;
    }
    return name.toLowerCase().includes(q);
  }

  ngOnDestroy(): void {
    this.clearSimTimer();
  }

  private clearSimTimer(): void {
    if (this.simTimer !== null) {
      clearInterval(this.simTimer);
      this.simTimer = null;
    }
  }

  resetSimulation(): void {
    this.clearSimTimer();
    this.simState = 'idle';
    this.simProgress = 0;
    this.simStepIndex = 0;
    this.simSamples = 0;
    this.simExcuse = '';
  }

  private generateSimExcuse(season: LeafsSeason): string {
    const candidates: Array<{ name: string; role: 'F' | 'D' | 'G' }> = [
      ...season.forwards.slice(0, 3).map(p => ({ name: p.name, role: 'F' as const })),
      ...season.defensemen.slice(0, 2).map(p => ({ name: p.name, role: 'D' as const })),
      ...season.goalies.slice(0, 1).map(p => ({ name: p.name, role: 'G' as const })),
    ];

    if (candidates.length === 0) {
      return 'The team bus got stuck in traffic on the Gardiner Expressway before Game 4.';
    }

    const pick = candidates[Math.floor(Math.random() * candidates.length)];

    const skaterLines = [
      `${pick.name} scored on his own net in Game 4.`,
      `${pick.name} ate too many sausages before the game.`,
      `${pick.name} forgot to take his skate guards off for the opening faceoff.`,
      `${pick.name} got a 5-minute major for arguing with the Zamboni driver.`,
      `${pick.name} got trapped in the penalty box after the door jammed.`,
    ];

    const defenseLines = [
      `${pick.name} fired a clearing attempt straight into his own net in Game 4.`,
      `${pick.name} pinched at the blue line and didn't skate back until Tuesday.`,
      `${pick.name} ate too many pre-game sausages and pulled a hamstring.`,
      `${pick.name} broke his stick on a routine pass and tried defending with a glove.`,
    ];

    const goalieLines = [
      `${pick.name} had a hole in his pads all series.`,
      `${pick.name} blinked right as a dump-in crossed the red line in Game 4.`,
      `${pick.name} ate too many sausages before warmups and couldn't drop into the butterfly.`,
      `${pick.name} skated to the wrong bench during a delayed penalty.`,
      `The zamboni driver played in net for us and he didn't do that well.`,
    ];

    const pool =
      pick.role === 'G' ? goalieLines :
      pick.role === 'D' ? defenseLines :
      skaterLines;

    return pool[Math.floor(Math.random() * pool.length)];
  }

  startAiSimulation(): void {
    this.clearSimTimer();
    if (!this.selectedSeason?.stanleyCupWinner) {
      this.resetSimulation();
      return;
    }
    const seasonSnapshot = this.selectedSeason;
    this.simState = 'running';
    this.simProgress = 0;
    this.simStepIndex = 0;
    this.simSamples = 0;
    this.simLossCount = Math.floor(Math.random() * (9998 - 9800 + 1)) + 9800;
    this.simExcuse = '';

    const totalTicks = 70; // 7.0 seconds at 100ms
    let tick = 0;
    this.simTimer = setInterval(() => {
      tick++;
      this.simProgress = Math.min(100, Math.round((tick / totalTicks) * 100));
      this.simSamples = Math.min(this.simLossCount, Math.round((tick / totalTicks) * this.simLossCount));
      this.simStepIndex = Math.min(
        this.simMessages.length - 1,
        Math.floor((tick / totalTicks) * this.simMessages.length)
      );

      if (tick >= totalTicks) {
        this.clearSimTimer();
        this.simProgress = 100;
        this.simSamples = this.simLossCount;
        this.simExcuse = this.generateSimExcuse(seasonSnapshot);
        this.simState = 'done';
      }
    }, 100);
  }

  selectEra(eraId: string): void {
    this.selectedEra = eraId;
    const list = this.filteredSeasons;
    if (list.length > 0 && (!this.selectedSeason || !list.includes(this.selectedSeason))) {
      this.selectedSeason = list[0];
      this.resetSimulation();
    }
  }

  selectSeason(season: LeafsSeason): void {
    this.selectedSeason = season;
    this.resetSimulation();
  }

  jumpToSeason(season: LeafsSeason): void {
    this.searchQuery = '';
    this.selectedEra = 'all';
    this.playoffFilter = 'all';
    this.selectedSeason = season;
    this.resetSimulation();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  stepSeason(delta: number): void {
    const list = this.filteredSeasons;
    if (!this.selectedSeason || list.length === 0) return;
    const idx = list.indexOf(this.selectedSeason);
    const nextIdx = idx + delta;
    if (nextIdx >= 0 && nextIdx < list.length) {
      this.selectedSeason = list[nextIdx];
      this.resetSimulation();
    }
  }

  canStep(delta: number): boolean {
    const list = this.filteredSeasons;
    if (!this.selectedSeason || list.length === 0) return false;
    const idx = list.indexOf(this.selectedSeason);
    const nextIdx = idx + delta;
    return nextIdx >= 0 && nextIdx < list.length;
  }

  formatOrdinal(n: number | null): string {
    if (n == null) return '—';
    const mod100 = n % 100;
    if (mod100 >= 11 && mod100 <= 13) return `${n}th`;
    switch (n % 10) {
      case 1: return `${n}st`;
      case 2: return `${n}nd`;
      case 3: return `${n}rd`;
      default: return `${n}th`;
    }
  }

  formatRecord(s: LeafsSeason): string {
    if (!s.record) return '—';
    const r = s.record;
    if (r.t !== null) return `${r.w}-${r.l}-${r.t}`;
    if (r.otl !== null) return `${r.w}-${r.l}-${r.otl}`;
    return `${r.w}-${r.l}`;
  }

  formatPosition(pos: string): string {
    switch (pos) {
      case 'C': return 'Center';
      case 'L': return 'Left Wing';
      case 'R': return 'Right Wing';
      case 'D': return 'Defense';
      case 'G': return 'Goalie';
      default: return pos;
    }
  }
}
