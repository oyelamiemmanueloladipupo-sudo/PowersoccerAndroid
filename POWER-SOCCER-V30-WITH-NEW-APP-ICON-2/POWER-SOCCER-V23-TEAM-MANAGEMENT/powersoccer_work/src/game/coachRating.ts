import type { Club, Manager, Player } from './types';
import { MANAGERS } from './data';

/** Weighted club strength: squad quality remains primary, coaching adds a meaningful tactical layer. */
export function calculateCoachRating(manager?: Manager): number {
  if (!manager) return 70;
  const overall = manager.overall ?? 70;
  const attack = manager.attacking ?? 70;
  const defence = manager.defending ?? 70;
  const tactics = manager.tactics ?? 70;
  const development = manager.development ?? 70;
  return Math.round(overall * 0.25 + attack * 0.2 + defence * 0.2 + tactics * 0.25 + development * 0.1);
}

export function calculateClubStrength(players: Player[], manager?: Manager): number {
  const squad = players.length ? players.reduce((sum, p) => sum + p.ovr, 0) / players.length : 65;
  const coach = calculateCoachRating(manager);
  return Math.max(1, Math.min(99, Math.round(squad * 0.78 + coach * 0.22)));
}

export function getCoachImpact(manager?: Manager): number {
  return Math.round((calculateCoachRating(manager) - 70) * 0.22);
}

export function getClubStrength(club: Club): number {
  const coach = MANAGERS.find((m) => m.name.toLowerCase() === club.managerName.toLowerCase());
  return calculateClubStrength(club.players, coach);
}
