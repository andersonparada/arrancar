import type { FiltroDeClase } from './cartera-al-corte.js';

/** La línea que dice con qué filtros se armó un reporte, también los que están en «todos» (S-12, CV-20). */
export const describirFiltros = (filtros: ReadonlyArray<readonly [string, string] | string | null>): string =>
  filtros
    .flatMap((filtro) => {
      if (filtro === null) return [];
      return [typeof filtro === 'string' ? filtro : `${filtro[0]}: ${filtro[1]}`];
    })
    .join(' · ');

const CLASES: Record<FiltroDeClase, string> = {
  todas: 'formales y de control',
  formal: 'solo formales (incluye saldos iniciales)',
  control: 'solo de control',
};

export const filtroDeClase = (clase: FiltroDeClase) => ['Clase', CLASES[clase]] as const;

const FORMAS: Record<string, string> = {
  deposito: 'depósito en el banco',
  nota_ligada: 'depósito que ya está en Bancos',
  solo_retenciones: 'solo retenciones',
  directo: 'directo (sin caja ni banco)',
  caja: 'en la caja',
  tarjeta: 'tarjeta',
  cuenta_de_apertura: 'cuenta de apertura',
};

const MEDIOS: Record<string, string> = {
  efectivo: 'efectivo',
  cheque: 'cheque',
  transferencia: 'transferencia',
  tarjeta: 'tarjeta',
};

export const filtroDeForma = (forma: string | undefined) =>
  ['Forma', forma ? (FORMAS[forma] ?? forma) : 'todas'] as const;

export const filtroDeMedio = (medio: string | undefined) =>
  ['Medio', medio ? (MEDIOS[medio] ?? medio) : 'todos'] as const;
