import type { CatalogModule } from '../types/catalog';

/**
 * TORRES (armarios altos de piso) -- modulos NOVOS que ainda NAO estao
 * cadastrados como produto no site (sem preco/carrinho). Entram no
 * configurador so pra montar/visualizar, com selo "Em breve". Diferente dos
 * modulos da cozinha (que vem do WooCommerce via api/storeApi.ts), estes sao
 * LOCAIS: definidos aqui e anexados ao catalogo em
 * `store/configuratorStore.ts > loadCatalog`.
 *
 * Caracteristica especial: as torres se ENCAIXAM entre si na vertical (ima),
 * e SO entre elas -- nao grudam nos modulos normais da cozinha (ver o filtro
 * por `tower` em `utils/placement.ts` e as bandas livres em `utils/bands.ts`).
 */

export const TOWER_HEIGHT_CM = 152.5;
export const TOWER_DEPTH_CM = 67;

const FINISHES = ['Amazônia', 'Belline', 'Branco', 'Louro Freijó', 'Manhattan'];
const HANDLES = ['Alumínio', 'Bronze'];

const FINISH_SLUGS: Record<string, string> = {
  'Amazônia': 'amazonia',
  Belline: 'belline',
  Branco: 'branco',
  'Louro Freijó': 'louro-freijo',
  Manhattan: 'manhattan',
};
const HANDLE_SLUGS: Record<string, string> = {
  'Alumínio': 'aluminio',
  Bronze: 'bronze',
};

function norm(name: string): string {
  return name.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

/** Se o modulo e uma torre (pelo nome). */
export function isTower(name: string): boolean {
  return norm(name).includes('torre');
}

/** Chave de formato da torre (bate com o nome do arquivo da imagem). */
export function towerShapeKey(name: string): string | null {
  const n = norm(name);
  if (!n.includes('torre')) return null;
  if (n.includes('mista') || n.includes('nicho')) return 'torre-mista-70';
  if (n.includes('1 porta') || n.includes('1porta')) return 'torre-1porta-50';
  return 'torre-2portas-70';
}

/**
 * Foto exata da torre pra combinacao de acabamento/puxador. Arquivos em
 * `public/modules/torre-...--{cor}--{puxador}.jpg` (mesmo padrao dos demais
 * modulos). Sem cor escolhida, cai no padrao Branco/Aluminio.
 */
export function towerPhoto(name: string, finish?: string | null, handle?: string | null): string | null {
  const key = towerShapeKey(name);
  if (!key) return null;
  const f = (finish && FINISH_SLUGS[finish]) || 'branco';
  const h = (handle && HANDLE_SLUGS[handle]) || 'aluminio';
  return `/modules/${key}--${f}--${h}.jpg`;
}

/** As 3 torres como modulos locais do catalogo (preview "Em breve", sem preco). */
export function buildTowerModules(): CatalogModule[] {
  const common = {
    sku: '',
    permalink: '',
    description: '',
    minPriceCents: 0,
    maxPriceCents: 0,
    hasHandle: true,
    availableFinishes: FINISHES,
    availableHandles: HANDLES,
    variations: [] as CatalogModule['variations'],
    heightCm: TOWER_HEIGHT_CM,
    depthCm: TOWER_DEPTH_CM,
  };
  const mk = (id: number, name: string, slug: string, widthCm: number): CatalogModule => ({
    ...common,
    id,
    name,
    slug,
    availableWidths: [widthCm],
    images: [
      {
        id: 0,
        src: towerPhoto(name, 'Branco', 'Alumínio') ?? '',
        thumbnail: towerPhoto(name, 'Branco', 'Alumínio') ?? '',
        alt: name,
      },
    ],
  });
  return [
    mk(-101, 'Torre Mista 70cm', 'torre-mista-70', 70),
    mk(-102, 'Torre 2 Portas 70cm', 'torre-2portas-70', 70),
    mk(-103, 'Torre 1 Porta 50cm', 'torre-1porta-50', 50),
  ];
}
