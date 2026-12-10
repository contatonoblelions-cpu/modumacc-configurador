import { useState } from 'react';
import { useConfiguratorStore } from '../store/configuratorStore';
import { totalPriceCents, formatMeters } from '../utils/layout';
import { formatBRL } from '../api/parseAttributes';
import { addAllToCartAndRedirect } from '../utils/cartUrl';
import { isTower } from '../utils/towers';
import { AiVisualization } from './AiVisualization';

/**
 * Resumo fixo no rodapé: preço total em tempo real, e o botão muda com a
 * etapa — na montagem é "Próximo passo" (leva pra revisão, ver
 * `store/configuratorStore.ts` > `goToReview`), na revisão é o finalizar
 * de verdade (visualização com IA + ir pro carrinho).
 */
export function SummaryBar() {
  const step = useConfiguratorStore((s) => s.step);
  const room = useConfiguratorStore((s) => s.room);
  const modules = useConfiguratorStore((s) => s.modules);
  const finish = useConfiguratorStore((s) => s.finish);
  const handle = useConfiguratorStore((s) => s.handle);
  const catalog = useConfiguratorStore((s) => s.catalog);
  const resolving = useConfiguratorStore((s) => s.resolving);
  const goToReview = useConfiguratorStore((s) => s.goToReview);
  const [redirecting, setRedirecting] = useState(false);

  const total = totalPriceCents(modules);
  // Soma bruta de todos os módulos — só um resumo informativo pro mobile
  // (ver mockup: "2,30m de 3,00m ocupados"). Não há mais checagem de
  // "estouro": a posição livre em X/Y (ver `utils/placement.ts`) já nunca
  // deixa um módulo sair dos limites do espaço informado, então não existe
  // mais um estado de "não cabe" pra bloquear aqui.
  const usedCmTotal = modules.reduce((sum, m) => sum + m.widthCm, 0);
  // Torres sao preview ("Em breve"): sem preco/carrinho, ficam de fora da
  // conta do carrinho e NAO travam o checkout dos modulos de cozinha.
  const realModules = modules.filter((m) => !isTower(m.moduleName));
  const hasTower = modules.length !== realModules.length;
  const allResolved = realModules.every((m) => m.resolvedAddToCartUrl);
  // Igual a pagina do produto no site: exige escolher cor e (quando o modulo
  // tem) puxador antes de avancar/finalizar -- nada de comprar com o padrao.
  const anyNeedsHandle = modules.some((m) => catalog.find((c) => c.id === m.moduleId)?.hasHandle);
  const needsChoice = modules.length > 0 && (!finish || (anyNeedsHandle && !handle));
  const canProceed = modules.length > 0 && !needsChoice;
  const canFinish = realModules.length > 0 && !needsChoice && allResolved && !resolving;

  async function handleFinish() {
    setRedirecting(true);
    try {
      await addAllToCartAndRedirect(modules);
    } finally {
      setRedirecting(false);
    }
  }

  return (
    <div className="flex flex-col gap-1 border-t border-brand-silver-200/70 bg-white/80 px-3 py-1 backdrop-blur-md sm:flex-row sm:items-center sm:justify-between sm:gap-3 sm:px-6 sm:py-4">
      <div className="flex items-center justify-between gap-2 md:block">
        <div>
          <p className="text-xs text-brand-silver-600">
            {modules.length} {modules.length === 1 ? 'módulo' : 'módulos'}
            {resolving && ' · atualizando preços...'}
          </p>
          <p className="text-base font-semibold text-brand-navy-900 sm:text-xl">{formatBRL(total)}</p>
              {needsChoice && (
                <p className="text-[11px] font-medium text-amber-600">Escolha a cor e o puxador para continuar</p>
              )}
              {hasTower && (
                <p className="text-[11px] font-medium text-brand-accent-700">As torres são pré-visualização (Em breve) e não entram no carrinho.</p>
              )}
          {room && step !== 'room' && (
            <p className="text-[11px] text-brand-silver-500 md:hidden">
              {formatMeters(usedCmTotal)} de {formatMeters(room.widthCm)} ocupados
            </p>
          )}
        </div>
        {/* Ícone de carrinho, só decorativo, só no mobile — reforça o botão abaixo. */}
        <svg
          viewBox="0 0 24 24"
          className="h-5 w-5 shrink-0 text-brand-navy-700 md:hidden"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          aria-hidden="true"
        >
          <circle cx="9" cy="20" r="1.4" fill="currentColor" stroke="none" />
          <circle cx="18" cy="20" r="1.4" fill="currentColor" stroke="none" />
          <path
            d="M2.5 3h2l2.2 11.4a1.8 1.8 0 0 0 1.8 1.5h8.6a1.8 1.8 0 0 0 1.77-1.47L20.9 7.5H6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>
      {step === 'build' ? (
        <div className="flex flex-row gap-2 sm:flex-row sm:items-center sm:gap-3">
          {/*
            Botão "Visualizar em 3D" já aparece aqui, durante a montagem —
            não só depois de "Próximo passo" — porque o pedido do cliente foi
            justamente esse: ver o resultado com IA a qualquer momento
            enquanto está montando, sem precisar avançar de etapa primeiro.
          */}
          <AiVisualization />
          <button
            onClick={goToReview}
            disabled={!canProceed}
            className="flex-1 rounded-lg bg-brand-navy-800 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-brand-navy-900 disabled:cursor-not-allowed disabled:bg-brand-silver-400 sm:flex-none sm:px-6 sm:py-3 sm:text-base"
          >
            Próximo passo →
          </button>
        </div>
      ) : (
        <div className="flex flex-row gap-2 sm:flex-row sm:items-center sm:gap-3">
          <AiVisualization />
          <button
            onClick={handleFinish}
            disabled={!canFinish || redirecting}
            className="flex-1 rounded-lg bg-brand-navy-800 px-4 py-2 text-sm font-medium text-white transition hover:bg-brand-navy-900 disabled:cursor-not-allowed disabled:bg-brand-silver-400 sm:flex-none sm:px-6 sm:py-3 sm:text-base"
          >
            {redirecting ? 'Enviando pro carrinho...' : 'Adicionar tudo ao carrinho'}
          </button>
        </div>
      )}
    </div>
  );
}
