import { useState, useEffect } from 'react';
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

/**
 * Classifica a animacao de cada modulo pelo nome:
 * - porta (sem nicho) -> porta inteira gira (door)
 * - porta + nicho (ex. Torre 2 Portas com Nicho) -> so a parte das portas (topo)
 *   gira; o nicho (vaos abertos, embaixo) fica parado (doorTop)
 * - gaveteiro/gavetas -> cada gaveta desliza, uma por vez (drawer)
 * - basculante -> levanta (flip)
 * - nicho, microondas, cooktop e cia -> nao anima (static)
 */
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

/** Fracao do topo ocupada pelas portas num modulo "portas + nicho". */
const DOOR_TOP_FRACTION = 0.46;
/** Quantas gavetas um gaveteiro tem (aproximacao visual). */
const DRAWER_COUNT = 3;

/** Quantas portas o modulo tem (pelo nome: '2 Portas' -> 2, '1 Porta' -> 1). */
function doorCount(name: string): number {
  const mnum = name.toLowerCase().match(/(\d+)\s*porta/);
  if (mnum) { const n = parseInt(mnum[1], 10); if (n >= 1 && n <= 6) return n; }
  return 1;
}

/** Passo da animacao: qual modulo e qual parte esta aberta agora. */
interface Step {
  mi: number;
  part: 'door' | 'flip' | 'drawer';
  d?: number;
}

/** Interior desenhado (fundo branco + prateleira + alguns itens simulados). */
function Interior() {
  return (
    <div
      className="absolute inset-0 overflow-hidden rounded-[2px]"
      style={{
        background: 'linear-gradient(180deg, #ffffff 0%, #f1f1ef 100%)',
        boxShadow: 'inset 0 2px 10px rgba(0,0,0,0.28), inset 0 -2px 6px rgba(0,0,0,0.12)',
      }}
    >
      {/* prateleira do meio */}
      <div className="absolute inset-x-0" style={{ top: '50%', height: '3px', background: 'rgba(0,0,0,0.12)', boxShadow: '0 3px 4px rgba(0,0,0,0.12)' }} />
      {/* itens (latas / pote / garrafa) simulados */}
      <div className="absolute" style={{ left: '10%', top: '26%', width: '15%', height: '20%', borderRadius: 3, background: 'linear-gradient(180deg,#d4613f,#b24a2c)', boxShadow: 'inset 0 0 0 2px rgba(255,255,255,0.25)' }} />
      <div className="absolute" style={{ left: '30%', top: '28%', width: '13%', height: '18%', borderRadius: 3, background: 'linear-gradient(180deg,#4a7fb0,#355f86)', boxShadow: 'inset 0 0 0 2px rgba(255,255,255,0.25)' }} />
      <div className="absolute" style={{ left: '66%', top: '20%', width: '12%', height: '26%', borderRadius: '6px 6px 2px 2px', background: 'linear-gradient(180deg,#7cae6b,#5d8a50)' }} />
      <div className="absolute" style={{ left: '14%', top: '60%', width: '20%', height: '30%', borderRadius: 4, background: 'linear-gradient(180deg,#e6c15a,#c89f3b)' }} />
      <div className="absolute" style={{ left: '46%', top: '58%', width: '14%', height: '34%', borderRadius: '7px 7px 3px 3px', background: 'linear-gradient(180deg,#b7c2cc,#8c99a4)' }} />
    </div>
  );
}

/**
 * Colagem PRECISA + ANIMACAO: cola as fotos reais dos modulos na posicao
 * exata, e ao abrir a visualizacao "abre" cada modulo que tem porta/gaveta,
 * um por vez, em loop, revelando um interior desenhado. Nicho/microondas
 * (sem porta) ficam parados.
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

  // Monta a lista de passos (so modulos animaveis). Gaveteiro vira varios passos.
  const kinds = modules.map((m) => classifyAnim(m.moduleName));
  const steps: Step[] = [];
  kinds.forEach((k, mi) => {
    if (k === 'door' || k === 'doorTop') { const dn = doorCount(modules[mi].moduleName); for (let d = 0; d < dn; d++) steps.push({ mi, part: 'door', d }); }
    else if (k === 'flip') steps.push({ mi, part: 'flip' });
    else if (k === 'drawer') for (let d = 0; d < DRAWER_COUNT; d++) steps.push({ mi, part: 'drawer', d });
  });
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

  const doorTransition = 'transform 0.9s cubic-bezier(0.4, 0, 0.2, 1)';

  function renderModule(m: (typeof modules)[number], mi: number) {
    const left = (m.offsetXCm / room!.widthCm) * 100;
    const top = (m.offsetYCm / room!.heightCm) * 100;
    const width = (m.widthCm / room!.widthCm) * 100;
    const height = (m.heightCm / room!.heightCm) * 100;
    const kind = kinds[mi];
    const photo = hasModulePhoto(m.moduleName);

    const boxStyle = {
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

    // Sem animacao (nicho, microondas...) ou sem foto: so a frente estatica.
    if (kind === 'static' || !photo) {
      return (
        <div key={m.instanceId} className="absolute overflow-hidden rounded-[2px] ring-1 ring-black/10" style={{ ...boxStyle, perspective: undefined }}>
          {front}
        </div>
      );
    }

    // GAVETEIRO: cada gaveta e uma fatia da frente que desliza pra fora.
    if (kind === 'drawer') {
      return (
        <div key={m.instanceId} className="absolute rounded-[2px]" style={boxStyle}>
          <Interior />
          {Array.from({ length: DRAWER_COUNT }).map((_, d) => {
            const isOpen = !!cur && cur.mi === mi && cur.part === 'drawer' && cur.d === d;
            return (
              <div key={d} className="absolute inset-x-0 overflow-hidden" style={{ top: `${(d / DRAWER_COUNT) * 100}%`, height: `${100 / DRAWER_COUNT}%` }}>
                <div
                  className="absolute inset-0 overflow-hidden ring-1 ring-black/10"
                  style={{
                    transform: isOpen ? 'translateY(52%) scale(1.03)' : 'none',
                    transition: 'transform 0.8s cubic-bezier(0.4, 0, 0.2, 1)',
                    boxShadow: isOpen ? '0 8px 14px rgba(0,0,0,0.35)' : 'none',
                    zIndex: isOpen ? 5 : 1,
                  }}
                >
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

    // BASCULANTE: a frente levanta (gira no eixo de cima).
    if (kind === 'flip') {
      const isOpen = !!cur && cur.mi === mi && cur.part === 'flip';
      return (
        <div key={m.instanceId} className="absolute rounded-[2px]" style={boxStyle}>
          <Interior />
          <div
            className="absolute inset-0 overflow-hidden rounded-[2px] ring-1 ring-black/10"
            style={{ transformOrigin: 'center top', transform: isOpen ? 'rotateX(78deg)' : 'none', transition: doorTransition, backfaceVisibility: 'hidden' }}
          >
            {front}
          </div>
        </div>
      );
    }

    // PORTA: inteira (door) ou so o topo (doorTop, quando ha nicho embaixo).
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
                <div
                  className="absolute inset-0 overflow-hidden ring-1 ring-black/10"
                  style={{
                    transformOrigin: hingeLeft ? 'left center' : 'right center',
                    transform: isOpen ? (hingeLeft ? 'rotateY(-100deg)' : 'rotateY(100deg)') : 'none',
                    transition: doorTransition,
                    backfaceVisibility: 'hidden',
                  }}
                >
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
      <div className="relative w-full overflow-hidden rounded-lg bg-brand-silver-100">
        {hasPhoto ? (
          <img src={roomPhoto!.previewUrl} alt="Foto do ambiente enviada" className="block w-full" />
        ) : (
          <div
            className="w-full"
            style={{
              aspectRatio: `${room.widthCm} / ${room.heightCm}`,
              backgroundImage:
                'linear-gradient(180deg, #eff2f3 0%, #dde3e5 88%, #cdbca0 88%, #cdbca0 100%)',
            }}
          />
        )}

        <div
          className={
            hasPhoto
              ? 'absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2'
              : 'absolute inset-0'
          }
          style={hasPhoto ? { width: '72%', aspectRatio: `${room.widthCm} / ${room.heightCm}` } : undefined}
        >
          <div className="relative h-full w-full drop-shadow-[0_4px_12px_rgba(0,0,0,0.35)]">
            {fridge && (
              <img
                src={FRIDGE_PHOTO}
                alt="Geladeira (referência)"
                className="absolute z-0 object-fill"
                style={{
                  left: `${(fridge.offsetXCm / room.widthCm) * 100}%`,
                  bottom: 0,
                  width: `${(fridge.widthCm / room.widthCm) * 100}%`,
                  height: `${(fridge.heightCm / room.heightCm) * 100}%`,
                }}
              />
            )}
            {stove && (
              <img
                src={STOVE_PHOTO}
                alt="Fogão (referência)"
                className="absolute z-0 object-fill"
                style={{
                  left: `${(stove.offsetXCm / room.widthCm) * 100}%`,
                  bottom: 0,
                  width: `${(stove.widthCm / room.widthCm) * 100}%`,
                  height: `${(stove.heightCm / room.heightCm) * 100}%`,
                }}
              />
            )}
            {modules.map((m, mi) => renderModule(m, mi))}
            {sink && (
              <div
                className="absolute z-30"
                style={{
                  left: `${(sink.offsetXCm / room.widthCm) * 100}%`,
                  top: `${counterRatio * 100 - 13}%`,
                  width: `${(sink.widthCm / room.widthCm) * 100}%`,
                  height: '13%',
                }}
              >
                {/* Torneira apoiada EM CIMA da bancada (acima dos modulos inferiores). */}
                <div className="absolute" style={{ left: '50%', bottom: '10%', transform: 'translateX(-50%)', width: '16%', minWidth: 7, height: '94%' }}>
                  <SinkFixture className="h-full w-full drop-shadow" />
                </div>
                {/* Fio fino da bancada, exatamente na linha de topo dos modulos de baixo. */}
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
