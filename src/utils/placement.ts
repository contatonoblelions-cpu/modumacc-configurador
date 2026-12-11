import type { RoomDimensions } from '../types/composition';

export interface PlacedRect {
  x: number;
  y: number;
  widthCm: number;
  heightCm: number;
  /** Quando true, o retangulo conta pra COLISAO (nao invadir) mas NAO vira alvo de ima/encaixe. Usado em geladeira/fogao. */
  noSnap?: boolean;
  /** Faixa aerea (superior): encaixe nos 4 lados so acontece entre modulos superiores. */
  superior?: boolean;
  /** Torre: so faz ima/encaixe com OUTRAS torres (nunca com modulo normal). */
  tower?: boolean;
}

export interface Point {
  x: number;
  y: number;
}

export interface YBounds {
  minY: number;
  maxY: number;
}

export function resolvePositionCm(
  others: PlacedRect[],
  desired: Point,
  size: { widthCm: number; heightCm: number },
  room: RoomDimensions,
  fallback: Point,
  yBounds?: YBounds,
): Point {
  const maxX = Math.max(0, room.widthCm - size.widthCm);
  const minY = yBounds ? yBounds.minY : 0;
  const maxY = yBounds ? yBounds.maxY : Math.max(0, room.heightCm - size.heightCm);
  const clamp = (x: number, y: number): Point => ({
    x: Math.min(maxX, Math.max(0, x)),
    y: Math.min(maxY, Math.max(minY, y)),
  });
  const overlaps = (x: number, y: number) =>
    others.some(
      (o) =>
        x < o.x + o.widthCm &&
        x + size.widthCm > o.x &&
        y < o.y + o.heightCm &&
        y + size.heightCm > o.y,
    );

  const clamped = clamp(desired.x, desired.y);
  if (!overlaps(clamped.x, clamped.y)) return clamped;

  const stepCm = 5;
  const maxRadius = Math.max(room.widthCm, room.heightCm);
  for (let radius = stepCm; radius <= maxRadius; radius += stepCm) {
    for (let angleDeg = 0; angleDeg < 360; angleDeg += 24) {
      const rad = (angleDeg * Math.PI) / 180;
      const candidate = clamp(
        clamped.x + radius * Math.cos(rad),
        clamped.y + radius * Math.sin(rad),
      );
      if (!overlaps(candidate.x, candidate.y)) return candidate;
    }
  }
  return clamp(fallback.x, fallback.y);
}

export const SNAP_CM = 12;

const EPS = 0.01;

export function snapPositionCm(
  others: PlacedRect[],
  pos: Point,
  size: { widthCm: number; heightCm: number },
  room: RoomDimensions,
  yBounds?: YBounds,
  selfSuperior: boolean = false,
  selfTower: boolean = false,
): Point {
  const maxX = Math.max(0, room.widthCm - size.widthCm);
  const minY = yBounds ? yBounds.minY : 0;
  const maxY = yBounds ? yBounds.maxY : Math.max(0, room.heightCm - size.heightCm);

  const overlapsAt = (x: number, y: number) =>
    others.some(
      (o) =>
        x < o.x + o.widthCm - EPS &&
        x + size.widthCm > o.x + EPS &&
        y < o.y + o.heightCm - EPS &&
        y + size.heightCm > o.y + EPS,
    );

  const horizontallyOverlaps = (o: PlacedRect) =>
    pos.x < o.x + o.widthCm && pos.x + size.widthCm > o.x;
  // Modulos superiores encaixam ao chegar PERTO (dentro de SNAP_CM) por qualquer lado.
  // Aereos (superiores): ima mais forte (~30cm), pra grudar/alinhar igual aos inferiores (VD17).
  const SNAP = selfSuperior ? 30 : SNAP_CM;
  const horizontallyNear = (o: PlacedRect) =>
    pos.x < o.x + o.widthCm + SNAP && pos.x + size.widthCm > o.x - SNAP;
  const canStackY = (o: PlacedRect) =>
    selfSuperior && o.superior ? horizontallyNear(o) : horizontallyOverlaps(o);

  function snapAxis(
    value: number,
    min: number,
    max: number,
    candidates: number[],
  ): number {
    let best = value;
    let bestDist = SNAP;
    for (const c of candidates) {
      if (c < min - EPS || c > max + EPS) continue;
      const dist = Math.abs(c - value);
      if (dist <= bestDist) {
        bestDist = dist;
        best = c;
      }
    }
    return Math.min(max, Math.max(min, best));
  }

  // --- Y primeiro: "linhas-guia" horizontais imaginarias ---
  // O TOPO (e a BASE) de cada modulo ja colocado viram uma linha invisivel;
  // quando o modulo arrastado chega perto (< SNAP_CM), ele gruda nessa linha.
  // Assim da pra posicionar livre na altura que quiser, mas os topos alinham
  // sozinhos quando voce aproxima um do outro. Empilhar (sentar em cima / sob)
  // so entra quando ha sobreposicao horizontal.
  const yCandidates: number[] = [minY, maxY];
  for (const o of others) {
    if (o.noSnap) continue; // geladeira/fogao nao atraem o ima
    // Torre faz ima com torre ou com modulo INFERIOR (base) -- nunca com aereo (superior).
    if (selfTower && o.superior) continue;
    if (o.tower && selfSuperior) continue;
    yCandidates.push(o.y);                               // topo alinha com topo
    yCandidates.push(o.y + o.heightCm - size.heightCm);  // base alinha com base
    if (canStackY(o)) {
      yCandidates.push(o.y + o.heightCm);                // sentar embaixo do vizinho
      yCandidates.push(o.y - size.heightCm);             // sentar em cima do vizinho
    }
  }
  const snappedY = snapAxis(pos.y, minY, maxY, yCandidates);

  // --- X depois, usando o Y ja alinhado: encostar RENTE nas laterais ---
  // (e alinhar bordas esquerda/direita) com quem estiver na mesma faixa vertical.
  const vOverlapAtSnapY = (o: PlacedRect) =>
    snappedY < o.y + o.heightCm && snappedY + size.heightCm > o.y;
  const vNearAtSnapY = (o: PlacedRect) =>
    snappedY < o.y + o.heightCm + SNAP && snappedY + size.heightCm > o.y - SNAP;
  const canSideX = (o: PlacedRect) =>
    selfSuperior && o.superior ? vNearAtSnapY(o) : vOverlapAtSnapY(o);
  const xCandidates: number[] = [0, maxX];
  for (const o of others) {
    if (o.noSnap) continue; // geladeira/fogao nao atraem o ima
    // Torre faz ima com torre ou com modulo INFERIOR (base) -- nunca com aereo (superior).
    if (selfTower && o.superior) continue;
    if (o.tower && selfSuperior) continue;
    // Limitador / ima invisivel de COLUNA: alinha as bordas com qualquer
    // vizinho, inclusive entre faixas -- os modulos de baixo alinham pela
    // coluna com os aereos de cima.
    xCandidates.push(o.x);                             // alinha borda esquerda
    xCandidates.push(o.x + o.widthCm - size.widthCm);  // alinha borda direita
    if (canSideX(o)) {
      xCandidates.push(o.x + o.widthCm);                 // rente a direita do vizinho (mesma faixa)
      xCandidates.push(o.x - size.widthCm);              // rente a esquerda do vizinho (mesma faixa)
    }
  }
  const snappedX = snapAxis(pos.x, 0, maxX, xCandidates);

  if (!overlapsAt(snappedX, snappedY)) return { x: snappedX, y: snappedY };
  if (!overlapsAt(snappedX, pos.y)) return { x: snappedX, y: pos.y };
  if (!overlapsAt(pos.x, snappedY)) return { x: pos.x, y: snappedY };
  return pos;
}

export function packedPositionCm(
  others: PlacedRect[],
  size: { widthCm: number; heightCm: number },
  room: RoomDimensions,
  yBounds?: YBounds,
  anchor: 'top' | 'bottom' = 'top',
): Point {
  const y = yBounds ? (anchor === 'bottom' ? yBounds.maxY : yBounds.minY) : 0;
  const start = { x: 0, y };
  return resolvePositionCm(others, start, size, room, start, yBounds);
}
