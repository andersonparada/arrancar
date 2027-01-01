import { formatearCantidadDeInventario } from '@/modulos/core/utilidades/formato';
import type { CausaDePerdida, ConsumoDeLote, Lote, LoteEnLista } from '../../servicios/lotes.api';
import { aDiezmilesimas, deDiezmilesimas, sinCeros } from '../cantidades';
import { productosEnUnaLinea } from './textos-de-varios';

/** En las palabras de quien cocina: sin IVA ni «ajuste». */
export const CAUSAS: Record<CausaDePerdida, string> = {
  perecedero_o_vencimiento: 'Se venció o se echó a perder solo',
  caso_fortuito: 'Accidente que no se pudo evitar',
  robo_o_hurto: 'Lo robaron',
  sin_causa_exceptuada: 'Otra cosa (descuido, mala preparación…)',
};

export const AYUDA_DE_CAUSA = 'Un descuido en la cocina no es un accidente que no se pudo evitar.';

export const ESTADOS_DE_PERDIDA = {
  por_aprobar: 'Por aprobar',
  aprobado: 'Aprobada',
  rechazado: 'Rechazada',
  anulado: 'Anulada',
} as const;

/** Lo que se sacó de un artículo, sumando sus lotes, frente a lo normal. */
export interface UsoDeArticulo {
  articuloId: string;
  nombre: string;
  unidad: string;
  usada: number;
  perdida: number;
  esperada: number;
  enLaReceta: boolean;
  lotes: string[];
}

function sumar(previo: UsoDeArticulo | undefined, consumo: ConsumoDeLote): UsoDeArticulo {
  const base = previo ?? {
    ...{ articuloId: consumo.articuloId, nombre: consumo.articuloNombre, unidad: consumo.unidadNombre },
    ...{ usada: 0, perdida: 0, esperada: 0, enLaReceta: false, lotes: [] },
  };
  return {
    ...base,
    usada: base.usada + aDiezmilesimas(consumo.cantidadUsada),
    perdida: base.perdida + aDiezmilesimas(consumo.cantidadPerdida),
    esperada: base.esperada + aDiezmilesimas(consumo.cantidadEsperada),
    enLaReceta: base.enLaReceta || consumo.renglonId !== null,
    lotes: consumo.loteCodigo ? [...base.lotes, consumo.loteCodigo] : base.lotes,
  };
}

export function usosDe(consumos: ConsumoDeLote[]): UsoDeArticulo[] {
  const porArticulo = new Map<string, UsoDeArticulo>();
  for (const consumo of consumos) {
    porArticulo.set(consumo.articuloId, sumar(porArticulo.get(consumo.articuloId), consumo));
  }
  return [...porArticulo.values()];
}

const cantidadDe = (valor: number, unidad: string) =>
  `${formatearCantidadDeInventario(sinCeros(deDiezmilesimas(valor)))} ${unidad}`;

/** «Usó 5 Libra más de lo normal»; nulo si salió lo que dice la receta. */
export function diferenciaDe({ usada, perdida, esperada, unidad, enLaReceta }: UsoDeArticulo): string | null {
  if (!enLaReceta) return 'No está en la receta';
  const diferencia = usada + perdida - esperada;
  if (diferencia === 0 || esperada === 0) return null;
  const contando = perdida > 0 ? ', contando lo perdido' : '';
  return `Usó ${cantidadDe(Math.abs(diferencia), unidad)} ${diferencia > 0 ? 'más' : 'menos'} de lo normal${contando}`;
}

export const textoDeUso = ({ usada, perdida, unidad }: UsoDeArticulo): string =>
  perdida > 0 ? `${cantidadDe(usada, unidad)} y ${cantidadDe(perdida, unidad)} perdidas` : cantidadDe(usada, unidad);

const FALTA = 'Falta aprobar esta pérdida; mientras tanto no se puede vender.';
const POR_OTRA_PERSONA = `${FALTA} La puede aprobar en Ajustes otra persona con permiso de aprobar, o el dueño nombrado de la empresa.`;

export const faltaAprobar = ({ perdidas }: Pick<Lote, 'perdidas'>) =>
  perdidas.find((perdida) => perdida.estado === 'por_aprobar');

/** Mientras espera aprobación, se dice quién la puede dar: quien anotó solo si la empresa lo permite o es el dueño. */
export function textoDeLoPerdido(lote: Pick<Lote, 'perdidas'>, puedeAprobarla = false): string {
  if (!faltaAprobar(lote)) return 'Lo perdido quedó anotado.';
  return puedeAprobarla ? FALTA : POR_OTRA_PERSONA;
}

export const tituloDelLote = ({ numero, recetaNombre }: LoteEnLista): string => `N.º ${numero} · ${recetaNombre}`;

type LoQueSalio = Pick<Lote, 'cantidadProducida' | 'cantidadDanada' | 'unidadNombre'> & {
  rinde?: Lote['rinde'];
  productos?: Lote['productos'];
};

/** Con varios productos: la lista de lo que salió; en la lista de lotes, sin ella, se dice lo usado en otro dato. */
export const salieronDe = (lote: LoQueSalio): string => {
  if (lote.rinde === 'varios') return lote.productos?.length ? productosEnUnaLinea(lote.productos) : 'nada';
  const buenos = `${formatearCantidadDeInventario(sinCeros(lote.cantidadProducida))} ${lote.unidadNombre}`;
  if (aDiezmilesimas(lote.cantidadDanada) === 0) {
    return aDiezmilesimas(lote.cantidadProducida) === 0 ? 'nada' : buenos;
  }
  return `${buenos} (con daño: ${formatearCantidadDeInventario(sinCeros(lote.cantidadDanada))})`;
};

/** La frase del lote recién guardado; si se perdió todo, no «salieron 0». */
export const fraseDeLoQueSalio = (lote: LoQueSalio): string => {
  const salieron = salieronDe(lote);
  return salieron === 'nada' ? 'no salió nada' : `salieron ${salieron}`;
};
