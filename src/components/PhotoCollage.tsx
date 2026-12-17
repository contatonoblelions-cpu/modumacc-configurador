import { useState, useEffect } from 'react';
import type { CSSProperties } from 'react';
import { useConfiguratorStore } from '../store/configuratorStore';
import { ModulePhoto, hasModulePhoto } from './ModulePhoto';
import { ModuleSchematic } from './ModuleSchematic';
import { SinkFixture } from './SinkFixture';
import { getFinishSwatch } from '../utils/finishSwatches';
import { getHandleColor } from '../utils/handleColors';
import { getCountertopRatio } from '../utils/bands';
import { FRIDGE_PHOTO } from '../utils/fridge';
import { STOVE_PHOTO } from '../utils/stove';

type AnimKind = 'door' | 'doorTop' | 'drawer' | 'flip' | 'static';

/** Classifica a animacao do modulo pelo nome. */
function classifyAnim(name: string): AnimKind {
  const n = name.toLowerCase();
  const hasPorta = n.includes('porta');
  const hasNicho = n.includes('nicho');
  if (hasPorta && hasNicho) return 'doorTop';
  if (hasPorta) return 'door';
  if (n.includes('gavet')) return 'drawer';
  if (n.includes('basculante')) return 'flip';
  return 'static';
}

/** Quantas portas o modulo tem (pelo nome: '2 Portas' -> 2, '1 Porta' -> 1). */
function doorCount(name: string): number {
  const mnum = name.toLowerCase().match(/(\d+)\s*porta/);
  if (mnum) { const n = parseInt(mnum[1], 10); if (n >= 1 && n <= 6) return n; }
  return 1;
}

const DOOR_TOP_FRACTION = 0.46;
const DRAWER_COUNT = 3;
const DOOR_TRANSITION = 'transform 0.9s cubic-bezier(0.4, 0, 0.2, 1)';

/** Passo da animacao. mi >= 0 = modulo; mi === -1 = geladeira/fogao (part diz qual). */
interface Step {
  mi: number;
  part: 'door' | 'flip' | 'drawer' | 'fridgeFreezer' | 'fridgeDoor' | 'stove';
  d?: number;
}

const KEYFRAMES = `
@keyframes mmFlame { 0%,100% { transform: scaleY(1) scaleX(1); opacity: 0.92; } 50% { transform: scaleY(1.22) scaleX(0.9); opacity: 1; } }
@keyframes mmFog { 0% { transform: translateY(10%) scale(0.7); opacity: 0; } 35% { opacity: 0.5; } 100% { transform: translateY(-130%) scale(1.5); opacity: 0; } }
`;

/** Interior de armario: fundo branco + prateleira + alguns itens. */
function Interior() {
  return (
    <div className="absolute inset-0 overflow-hidden rounded-[2px]" style={{ background: 'linear-gradient(180deg, #ffffff 0%, #f1f1ef 100%)', boxShadow: 'inset 0 2px 10px rgba(0,0,0,0.28), inset 0 -2px 6px rgba(0,0,0,0.12)' }}>
      <div className="absolute inset-x-0" style={{ top: '50%', height: '3px', background: 'rgba(0,0,0,0.12)', boxShadow: '0 3px 4px rgba(0,0,0,0.12)' }} />
      <div className="absolute" style={{ left: '10%', top: '26%', width: '15%', height: '20%', borderRadius: 3, background: 'linear-gradient(180deg,#d4613f,#b24a2c)', boxShadow: 'inset 0 0 0 2px rgba(255,255,255,0.25)' }} />
      <div className="absolute" style={{ left: '30%', top: '28%', width: '13%', height: '18%', borderRadius: 3, background: 'linear-gradient(180deg,#4a7fb0,#355f86)', boxShadow: 'inset 0 0 0 2px rgba(255,255,255,0.25)' }} />
      <div className="absolute" style={{ left: '66%', top: '20%', width: '12%', height: '26%', borderRadius: '6px 6px 2px 2px', background: 'linear-gradient(180deg,#7cae6b,#5d8a50)' }} />
      <div className="absolute" style={{ left: '14%', top: '60%', width: '20%', height: '30%', borderRadius: 4, background: 'linear-gradient(180deg,#e6c15a,#c89f3b)' }} />
      <div className="absolute" style={{ left: '46%', top: '58%', width: '14%', height: '34%', borderRadius: '7px 7px 3px 3px', background: 'linear-gradient(180deg,#b7c2cc,#8c99a4)' }} />
    </div>
  );
}

/** Uma chama de boca de fogao (acesa, com leve tremulada). */
function Flame({ left, delay }: { left: string; delay: string }) {
  return (
    <div className="absolute" style={{ left, top: '1%', width: '7%', height: '9%', transform: 'translateX(-50%)' }}>
      <div className="absolute inset-0" style={{ transformOrigin: 'center bottom', animation: `mmFlame 0.45s ease-in-out ${delay} infinite` }}>
        <div className="absolute" style={{ left: '15%', bottom: 0, width: '70%', height: '100%', borderRadius: '50% 50% 48% 48% / 62% 62% 38% 38%', background: 'radial-gradient(60% 70% at 50% 78%, #fff4c2 0%, #ffb02e 42%, #ff6a00 78%, rgba(255,106,0,0) 100%)' }} />
        <div className="absolute" style={{ left: '34%', bottom: 0, width: '32%', height: '52%', borderRadius: '50%', background: 'radial-gradient(60% 70% at 50% 70%, #cdebff 0%, #4aa3e0 70%, rgba(74,163,224,0) 100%)' }} />
      </div>
    </div>
  );
}

/** Interior da geladeira: prateleiras + frutas, legumes e garrafas. */
function FridgeInterior() {
  return (
    <div className="absolute inset-0 overflow-hidden" style={{ background: 'linear-gradient(180deg,#fbfdff 0%,#e9eef2 100%)', boxShadow: 'inset 0 2px 12px rgba(0,0,0,0.25)' }}>
      {['28%', '58%', '84%'].map((t) => (
        <div key={t} className="absolute inset-x-0" style={{ top: t, height: '2px', background: 'rgba(120,140,160,0.5)' }} />
      ))}
      {/* garrafas (prateleira alta) */}
      <div className="absolute" style={{ left: '12%', top: '6%', width: '9%', height: '20%', borderRadius: '6px 6px 2px 2px', background: 'linear-gradient(180deg,#8bd1a0,#3f8f5e)' }} />
      <div className="absolute" style={{ left: '26%', top: '4%', width: '9%', height: '22%', borderRadius: '6px 6px 2px 2px', background: 'linear-gradient(180deg,#e0a35a,#b06f2e)' }} />
      <div className="absolute" style={{ left: '40%', top: '7%', width: '8%', height: '19%', borderRadius: '6px 6px 2px 2px', background: 'linear-gradient(180deg,#9fb6c9,#6f8aa0)' }} />
      {/* frutas (prateleira do meio) */}
      <div className="absolute" style={{ left: '14%', top: '38%', width: '12%', height: '14%', borderRadius: '50%', background: 'radial-gradient(circle at 35% 30%,#ff8e7a,#d23b2a)' }} />
      <div className="absolute" style={{ left: '30%', top: '39%', width: '11%', height: '13%', borderRadius: '50%', background: 'radial-gradient(circle at 35% 30%,#ffc14d,#e08a1e)' }} />
      <div className="absolute" style={{ left: '46%', top: '40%', width: '11%', height: '12%', borderRadius: '50%', background: 'radial-gradient(circle at 35% 30%,#9ad15a,#5f9c34)' }} />
      <div className="absolute" style={{ left: '66%', top: '38%', width: '12%', height: '14%', borderRadius: '50%', background: 'radial-gradient(circle at 35% 30%,#ff8e7a,#d23b2a)' }} />
      {/* legumes (prateleira baixa) */}
      <div className="absolute" style={{ left: '16%', top: '66%', width: '20%', height: '10%', borderRadius: 7, background: 'linear-gradient(180deg,#7cc06a,#4e8a3f)' }} />
      <div className="absolute" style={{ left: '44%', top: '66%', width: '16%', height: '10%', borderRadius: 7, background: 'linear-gradient(180deg,#e07a4e,#b4532b)' }} />
      <div className="absolute" style={{ left: '66%', top: '66%', width: '16%', height: '10%', borderRadius: 7, background: 'linear-gradient(180deg,#d9c24a,#a8902a)' }} />
    </div>
  );
}

/** Interior do congelador: gelo + fumacinha subindo. */
function FreezerInterior() {
  return (
    <div className="absolute inset-0 overflow-hidden" style={{ background: 'linear-gradient(180deg,#eaf4fb 0%,#cfe2ef 100%)', boxShadow: 'inset 0 2px 12px rgba(0,0,0,0.22)' }}>
      {/* cubos de gelo */}
      {[['14%', '60%'], ['30%', '66%'], ['46%', '58%'], ['60%', '68%'], ['22%', '78%'], ['52%', '80%']].map(([l, t], i) => (
        <div key={i} className="absolute" style={{ left: l, top: t, width: '12%', height: '16%', borderRadius: 3, background: 'linear-gradient(135deg,rgba(255,255,255,0.95),rgba(190,220,240,0.7))', boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.8), 0 1px 2px rgba(0,0,0,0.15)' }} />
      ))}
      {/* fumacinha */}
      {[['30%', '0s'], ['55%', '0.9s'], ['42%', '1.7s']].map(([l, d], i) => (
        <div key={i} className="absolute" style={{ left: l, top: '40%', width: '26%', height: '40%', transform: 'translateX(-50%)', borderRadius: '50%', background: 'radial-gradient(circle,rgba(255,255,255,0.85) 0%,rgba(255,255,255,0) 70%)', filter: 'blur(3px)', animation: `mmFog 2.6s ease-in-out ${d} infinite` }} />
      ))}
    </div>
  );
}

/** Interior do forno: peru assado numa assadeira, com brilho quente. */
function OvenInterior() {
  return (
    <div className="absolute inset-0 overflow-hidden" style={{ background: 'linear-gradient(180deg,#3a2f26 0%,#20160f 100%)', boxShadow: 'inset 0 2px 14px rgba(0,0,0,0.6)' }}>
      <div className="absolute inset-x-0" style={{ bottom: 0, height: '55%', background: 'radial-gradient(60% 90% at 50% 100%, rgba(255,150,40,0.45), rgba(255,120,0,0) 70%)' }} />
      {/* grade */}
      <div className="absolute inset-x-[8%]" style={{ top: '34%', height: '2px', background: 'rgba(200,200,200,0.35)' }} />
      {/* assadeira */}
      <div className="absolute" style={{ left: '22%', top: '46%', width: '56%', height: '16%', borderRadius: '40%', background: 'linear-gradient(180deg,#b9bcc0,#7f8488)' }} />
      {/* peru */}
      <div className="absolute" style={{ left: '30%', top: '30%', width: '40%', height: '28%', borderRadius: '50% 50% 48% 48%', background: 'radial-gradient(60% 60% at 45% 35%,#e7a85a,#9c5a22)' }} />
      <div className="absolute" style={{ left: '26%', top: '40%', width: '12%', height: '10%', borderRadius: '50%', background: 'linear-gradient(180deg,#d59a4f,#8f4e1d)' }} />
      <div className="absolute" style={{ left: '62%', top: '40%', width: '12%', height: '10%', borderRadius: '50%', background: 'linear-gradient(180deg,#d59a4f,#8f4e1d)' }} />
    </div>
  );
}

/** Geladeira duplex: freezer (cima) e geladeira (baixo), portas uma por vez, comeca fechada. */
function FridgeFx({ style, openDoor, openFreezer }: { style: CSSProperties; openDoor: boolean; openFreezer: boolean }) {
  const SPLIT = 0.31; // topo = freezer; resto = geladeira
  return (
    <div className="absolute z-0" style={{ ...style, perspective: '1000px' }}>
      <div className="absolute inset-x-0 overflow-hidden" style={{ top: 0, height: `${SPLIT * 100}%` }}><FreezerInterior /></div>
      <div className="absolute inset-x-0 overflow-hidden" style={{ top: `${SPLIT * 100}%`, bottom: 0 }}><FridgeInterior /></div>
      {/* porta do freezer (cima) */}
      <div className="absolute inset-x-0 overflow-hidden" style={{ top: 0, height: `${SPLIT * 100}%` }}>
        <div className="absolute inset-0 overflow-hidden" style={{ transformOrigin: 'right center', transform: openFreezer ? 'rotateY(108deg)' : 'none', transition: DOOR_TRANSITION, backfaceVisibility: 'hidden' }}>
          <img src={FRIDGE_PHOTO} alt="" className="absolute left-0 w-full object-fill" style={{ top: 0, height: `${(1 / SPLIT) * 100}%` }} />
        </div>
      </div>
      {/* porta da geladeira (baixo) */}
      <div className="absolute inset-x-0 overflow-hidden" style={{ top: `${SPLIT * 100}%`, bottom: 0 }}>
        <div className="absolute inset-0 overflow-hidden" style={{ transformOrigin: 'right center', transform: openDoor ? 'rotateY(108deg)' : 'none', transition: DOOR_TRANSITION, backfaceVisibility: 'hidden' }}>
          <img src={FRIDGE_PHOTO} alt="" className="absolute left-0 w-full object-fill" style={{ bottom: 0, height: `${(1 / (1 - SPLIT)) * 100}%` }} />
        </div>
      </div>
    </div>
  );
}

/** Fogao: porta do forno abre pra baixo (peru dentro) e 5 bocas acesas em cima. */
function StoveFx({ style, openOven }: { style: CSSProperties; openOven: boolean }) {
  const OVENTOP = 0.24; // cooktop + painel (estatico)
  const OVENBOT = 0.82; // fim da porta do forno (abaixo sao os pes)
  const bandH = OVENBOT - OVENTOP;
  return (
    <div className="absolute z-0" style={{ ...style, perspective: '1000px' }}>
      {/* interior do forno (atras da porta) */}
      <div className="absolute inset-x-0 overflow-hidden" style={{ top: `${OVENTOP * 100}%`, height: `${bandH * 100}%` }}><OvenInterior /></div>
      {/* cooktop + painel (estatico, topo) */}
      <div className="absolute inset-x-0 overflow-hidden" style={{ top: 0, height: `${OVENTOP * 100}%` }}>
        <img src={STOVE_PHOTO} alt="" className="absolute left-0 w-full object-fill" style={{ top: 0, height: `${(1 / OVENTOP) * 100}%` }} />
      </div>
      {/* pes (estatico, base) */}
      <div className="absolute inset-x-0 overflow-hidden" style={{ top: `${OVENBOT * 100}%`, bottom: 0 }}>
        <img src={STOVE_PHOTO} alt="" className="absolute left-0 w-full object-fill" style={{ bottom: 0, height: `${(1 / (1 - OVENBOT)) * 100}%` }} />
      </div>
      {/* porta do forno (meio) abre pra baixo */}
      <div className="absolute inset-x-0 overflow-hidden" style={{ top: `${OVENTOP * 100}%`, height: `${bandH * 100}%` }}>
        <div className="absolute inset-0 overflow-hidden" style={{ transformOrigin: 'center bottom', transform: openOven ? 'rotateX(80deg)' : 'none', transition: DOOR_TRANSITION, backfaceVisibility: 'hidden' }}>
          <img src={STOVE_PHOTO} alt="" className="absolute left-0 w-full object-fill" style={{ top: `${-(OVENTOP / bandH) * 100}%`, height: `${(1 / bandH) * 100}%` }} />
        </div>
      </div>
      {/* bocas acesas em cima */}
      <Flame left="18%" delay="0s" />
      <Flame left="34%" delay="0.12s" />
      <Flame left="50%" delay="0.24s" />
      <Flame left="66%" delay="0.08s" />
      <Flame left="82%" delay="0.18s" />
    </div>
  );
}

/**
 * Colagem + animacao: cola as fotos dos modulos na posicao exata e, ao abrir
 * a visualizacao, "abre" cada movel (portas, gavetas, geladeira, forno) um
 * por vez, em loop, com interior desenhado. Nicho/microondas ficam parados.
 */
export function PhotoCollage() {
  const roomPhoto = useConfiguratorStore((s) => s.roomPhoto);
  const room = useConfiguratorStore((s) => s.room);
  const modules = useConfiguratorStore((s) => s.modules);
  const finish = useConfiguratorStore((s) => s.finish);
  const finishImageUrl = getFinishSwatch(finish);
  const handle = useConfiguratorStore((s) => s.handle);
  const handleColor = getHandleColor(handle);
  const sink = useConfiguratorStore((s) => s.sink);
  const fridge = useConfiguratorStore((s) => s.fridge);
  const stove = useConfiguratorStore((s) => s.stove);

  const kinds = modules.map((m) => classifyAnim(m.moduleName));
  const steps: Step[] = [];
  kinds.forEach((k, mi) => {
    if (k === 'door' || k === 'doorTop') { const dn = doorCount(modules[mi].moduleName); for (let d = 0; d < dn; d++) steps.push({ mi, part: 'door', d }); }
    else if (k === 'flip') steps.push({ mi, part: 'flip' });
    else if (k === 'drawer') for (let d = 0; d < DRAWER_COUNT; d++) steps.push({ mi, part: 'drawer', d });
  });
  if (fridge) { steps.push({ mi: -1, part: 'fridgeDoor' }); steps.push({ mi: -1, part: 'fridgeFreezer' }); }
  if (stove) steps.push({ mi: -1, part: 'stove' });
  const stepsKey = steps.map((s) => `${s.mi}.${s.part}.${s.d ?? ''}`).join('|');

  const [stepIdx, setStepIdx] = useState(-1);
  useEffect(() => {
    const total = stepsKey ? stepsKey.split('|').length : 0;
    if (total === 0) { setStepIdx(-1); return; }
    let p = 0;
    let aberto = false;
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      if (!aberto) { setStepIdx(p); aberto = true; timer = setTimeout(tick, 1400); }
      else { setStepIdx(-1); aberto = false; p = (p + 1) % total; timer = setTimeout(tick, 550); }
    };
    timer = setTimeout(tick, 600);
    return () => clearTimeout(timer);
  }, [stepsKey]);

  if (!room) return null;
  const counterRatio = getCountertopRatio(room);
  const hasPhoto = Boolean(roomPhoto);
  const cur = stepIdx >= 0 && stepIdx < steps.length ? steps[stepIdx] : null;

  function renderModule(m: (typeof modules)[number], mi: number) {
    const left = (m.offsetXCm / room!.widthCm) * 100;
    const top = (m.offsetYCm / room!.heightCm) * 100;
    const width = (m.widthCm / room!.widthCm) * 100;
    const height = (m.heightCm / room!.heightCm) * 100;
    const kind = kinds[mi];
    const photo = hasModulePhoto(m.moduleName);

    const boxStyle: CSSProperties = {
      left: `${left}%`,
      top: `${top}%`,
      width: `${width}%`,
      height: `${height}%`,
      perspective: '900px',
      zIndex: cur && cur.mi === mi ? 20 : 10,
    };

    const front = photo ? (
      <ModulePhoto name={m.moduleName} finish={finish} handle={handle} objectFit="fill" className="h-full w-full" />
    ) : (
      <ModuleSchematic name={m.moduleName} finishImageUrl={finishImageUrl} handleColor={handleColor} className="h-full w-full" />
    );

    if (kind === 'static' || !photo) {
      return (
        <div key={m.instanceId} className="absolute overflow-hidden rounded-[2px] ring-1 ring-black/10" style={{ ...boxStyle, perspective: undefined }}>
          {front}
        </div>
      );
    }

    if (kind === 'drawer') {
      return (
        <div key={m.instanceId} className="absolute rounded-[2px]" style={boxStyle}>
          <Interior />
          {Array.from({ length: DRAWER_COUNT }).map((_, d) => {
            const isOpen = !!cur && cur.mi === mi && cur.part === 'drawer' && cur.d === d;
            return (
              <div key={d} className="absolute inset-x-0 overflow-hidden" style={{ top: `${(d / DRAWER_COUNT) * 100}%`, height: `${100 / DRAWER_COUNT}%` }}>
                <div className="absolute inset-0 overflow-hidden ring-1 ring-black/10" style={{ transform: isOpen ? 'translateY(52%) scale(1.03)' : 'none', transition: 'transform 0.8s cubic-bezier(0.4, 0, 0.2, 1)', boxShadow: isOpen ? '0 8px 14px rgba(0,0,0,0.35)' : 'none', zIndex: isOpen ? 5 : 1 }}>
                  <div className="absolute inset-x-0" style={{ top: `${-d * 100}%`, height: `${DRAWER_COUNT * 100}%` }}>
                    {front}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      );
    }

    if (kind === 'flip') {
      const isOpen = !!cur && cur.mi === mi && cur.part === 'flip';
      return (
        <div key={m.instanceId} className="absolute rounded-[2px]" style={boxStyle}>
          <Interior />
          <div className="absolute inset-0 overflow-hidden rounded-[2px] ring-1 ring-black/10" style={{ transformOrigin: 'center top', transform: isOpen ? 'rotateX(78deg)' : 'none', transition: DOOR_TRANSITION, backfaceVisibility: 'hidden' }}>
            {front}
          </div>
        </div>
      );
    }

    // porta(s): 'door' (inteira) ou 'doorTop' (so o topo; nicho embaixo fica)
    const frac = kind === 'doorTop' ? DOOR_TOP_FRACTION : 1;
    const dn = doorCount(m.moduleName);
    return (
      <div key={m.instanceId} className="absolute rounded-[2px]" style={boxStyle}>
        {frac < 1 && (
          <div className="absolute inset-x-0 overflow-hidden ring-1 ring-black/10" style={{ top: `${frac * 100}%`, height: `${(1 - frac) * 100}%` }}>
            <div className="absolute inset-x-0" style={{ bottom: 0, height: `${(1 / (1 - frac)) * 100}%` }}>
              {front}
            </div>
          </div>
        )}
        <div className="absolute inset-x-0" style={{ top: 0, height: `${frac * 100}%` }}>
          <Interior />
          {Array.from({ length: dn }).map((_, k) => {
            const isOpen = !!cur && cur.mi === mi && cur.part === 'door' && cur.d === k;
            const hingeLeft = k < dn / 2;
            return (
              <div key={k} className="absolute overflow-hidden" style={{ left: `${(k / dn) * 100}%`, top: 0, width: `${100 / dn}%`, height: '100%' }}>
                <div className="absolute inset-0 overflow-hidden ring-1 ring-black/10" style={{ transformOrigin: hingeLeft ? 'left center' : 'right center', transform: isOpen ? (hingeLeft ? 'rotateY(-100deg)' : 'rotateY(100deg)') : 'none', transition: DOOR_TRANSITION, backfaceVisibility: 'hidden' }}>
                  <div className="absolute" style={{ left: `${-k * 100}%`, top: 0, width: `${dn * 100}%`, height: `${(1 / frac) * 100}%` }}>
                    {front}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div>
      <style>{KEYFRAMES}</style>
      <div className="relative w-full overflow-hidden rounded-lg bg-brand-silver-100">
        {hasPhoto ? (
          <img src={roomPhoto!.previewUrl} alt="Foto do ambiente enviada" className="block w-full" />
        ) : (
          <div className="w-full" style={{ aspectRatio: `${room.widthCm} / ${room.heightCm}`, backgroundImage: 'linear-gradient(180deg, #eff2f3 0%, #dde3e5 88%, #cdbca0 88%, #cdbca0 100%)' }} />
        )}

        <div
          className={hasPhoto ? 'absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2' : 'absolute inset-0'}
          style={hasPhoto ? { width: '72%', aspectRatio: `${room.widthCm} / ${room.heightCm}` } : undefined}
        >
          <div className="relative h-full w-full drop-shadow-[0_4px_12px_rgba(0,0,0,0.35)]">
            {fridge && (
              <FridgeFx
                style={{ left: `${(fridge.offsetXCm / room.widthCm) * 100}%`, bottom: 0, width: `${(fridge.widthCm / room.widthCm) * 100}%`, height: `${(fridge.heightCm / room.heightCm) * 100}%` }}
                openDoor={!!cur && cur.mi === -1 && cur.part === 'fridgeDoor'}
                openFreezer={!!cur && cur.mi === -1 && cur.part === 'fridgeFreezer'}
              />
            )}
            {stove && (
              <StoveFx
                style={{ left: `${(stove.offsetXCm / room.widthCm) * 100}%`, bottom: 0, width: `${(stove.widthCm / room.widthCm) * 100}%`, height: `${(stove.heightCm / room.heightCm) * 100}%` }}
                openOven={!!cur && cur.mi === -1 && cur.part === 'stove'}
              />
            )}
            {modules.map((m, mi) => renderModule(m, mi))}
            {sink && (
              <div
                className="absolute z-30"
                style={{ left: `${(sink.offsetXCm / room.widthCm) * 100}%`, top: `${counterRatio * 100 - 13}%`, width: `${(sink.widthCm / room.widthCm) * 100}%`, height: '13%' }}
              >
                <div className="absolute" style={{ left: '50%', bottom: '10%', transform: 'translateX(-50%)', width: '16%', minWidth: 7, height: '94%' }}>
                  <SinkFixture className="h-full w-full drop-shadow" />
                </div>
                <div className="absolute inset-x-0" style={{ bottom: 0, height: '10%', background: 'linear-gradient(180deg,#3a3f44,#15181b)', borderRadius: 2, boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.18)' }} />
              </div>
            )}
          </div>
        </div>
      </div>

      <p className="mt-2 text-xs text-brand-silver-600">
        {hasPhoto
          ? 'Posição aproximada, centralizada sobre a foto — é a colagem exata do que você montou.'
          : 'Prévia da composição num cenário neutro — é a colagem exata do que você montou.'}
      </p>
    </div>
  );
}
