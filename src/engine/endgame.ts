import { addStatus } from './combat/damage';
import { deriveSeed } from './rng';
import type { CombatState, EnemyDef, RunState } from './types';

export const secrets = ['frostfang', 'ember'] as const;
export type Secret = typeof secrets[number];
export type Path = Secret | 'endless';
export const endings = ['valley', ...secrets] as const;
export type Ending = typeof endings[number];

export function isSecret(value: unknown): value is Secret {
  return secrets.some(id => value === id);
}

export function canContinue(run: RunState, path: Path) {
  if (run.screen.type !== 'victory' || (!run.wave && !run.secret && run.act !== 3)) return false;
  if (path === 'endless') return true;
  return !run.wave && !run.secret && isSecret(path) && (path !== 'ember' || run.stats.elitesDefeated >= 2);
}

export function departureHp(run: RunState, path: Path) {
  return run.hp + Math.ceil((run.maxHp - run.hp) * (path === 'endless' ? 0.5 : 0.6));
}

// Keep the original expedition code. Each new circuit has independent map and site rolls.
export function routeSeed(run: Pick<RunState, 'seed' | 'wave'>) {
  return run.wave ? deriveSeed(run.seed, 0x280000 + run.wave) : run.seed;
}

export function waveAct(wave: number) {
  return (wave - 1) % 4;
}

// Bring early eras up to late-game danger, then raise the floor each circuit.
export function waveBonus(wave: number, enemy: EnemyDef) {
  const early = 3 - waveAct(wave);
  const boss = enemy.tier === 'boss';
  const unit = boss ? 36 : enemy.tier === 'elite' ? 18 : 11;
  return {
    hp: early * unit + wave * (boss ? 22 : 10),
    strength: early + wave,
  };
}

export function scaleWaveCombat(c: CombatState, wave: number, enemy: EnemyDef) {
  const bonus = waveBonus(wave, enemy);
  c.enemy.hp += bonus.hp;
  c.enemy.maxHp += bonus.hp;
  addStatus(c.enemy.statuses, 'strength', bonus.strength);
  c.events.push({ type: 'status', target: 'enemy', status: 'strength', amount: bonus.strength });
}
