import { formatearCantidadDeInventario } from '@/modulos/core/utilidades/formato';
import type { CausaDePerdida, ConsumoDeLote, Lote, LoteEnLista } from '../../servicios/lotes.api';
import { aDiezmilesimas, deDiezmilesimas, sinCeros } from '../cantidades';
import { losDe } from '@/modulos/core/utilidades/unidades';
import { cantidadCon, productosEnUnaLinea } from './textos-de-varios';

/** En las palabras de quien cocina: sin IVA ni «ajuste». */
export const CAUSAS: Record<CausaDePerdida, string> = {
  perecedero_o_vencimiento: 'Se venció o se echó a perder solo',
  caso_fortuito: 'Accidente que no se pudo evitar',
  robo_o_hurto: 'Lo robaron',
  sin_causa_exceptuada: 'Otra cosa (descuido, mala preparación…)',
};

export const AYUDA_DE_CAUSA = 'Un descuido en la cocina no es un accidente que no se pudo evitar.';

/**
 * Lo que se hace cuando un lote mal anotado ya no se puede anular. No se ofrece un ajuste: cada causa de faltante dice
 * algo que no pasó, y falta la respuesta del contador.
 */
export const QUE_HACER_CON_LOTE_YA_USADO = {
  deMas: 'Si anotó de más, no lo apunte como pérdida, robo ni accidente: eso nunca existió.',
  deMenos: 'Si anotó de menos, no anote otro lote por la diferencia: volvería a gastar los ingredientes.',
  siguiente:
    'Si lo que está mal es un peso, pida corregirlo con «Corregir el peso»; lo aprueba otra persona. Un corte olvidado o que no existió pregúnteselo a su contador.',
};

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
  /** La materia prima de un lote de varios: es la que manda, no tiene un «normal» propio. */
  esBase: boolean;
  lotes: string[];
}

function sumar(previo: UsoDeArticulo | undefined, consumo: ConsumoDeLote): UsoDeArticulo {
  const base = previo ?? {
    ...{ articuloId: consumo.articuloId, nombre: consumo.articuloNombre, unidad: consumo.unidadNombre },
    ...{ usada: 0, perdida: 0, esperada: 0, enLaReceta: false, esBase: false, lotes: [] },
  };
  return {
    ...base,
    usada: base.usada + aDiezmilesimas(consumo.cantidadUsada),
    perdida: base.perdida + aDiezmilesimas(consumo.cantidadPerdida),
    esperada: base.esperada + aDiezmilesimas(consumo.cantidadEsperada),
    enLaReceta: base.enLaReceta || consumo.renglonId !== null,
    esBase: base.esBase || !!consumo.esBase,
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

const cantidadDe = (valor: number, unidad: string) => cantidadCon(deDiezmilesimas(valor), unidad);

/** «Usó 5 Libra más de lo normal»; nulo si salió lo que dice la receta. */
export function diferenciaDe(uso: UsoDeArticulo): string | null {
  const { usada, perdida, esperada, unidad, enLaReceta, esBase } = uso;
  if (!enLaReceta) return 'No está en la receta';
  if (esBase) return null;
  const diferencia = usada + perdida - esperada;
  if (diferencia === 0 || esperada === 0) return null;
  const contando = perdida > 0 ? ', contando lo perdido' : '';
  return `Usó ${cantidadDe(Math.abs(diferencia), unidad)} ${diferencia > 0 ? 'más' : 'menos'} de lo normal${contando}`;
}

export function textoDeUso({ usada, perdida, unidad }: UsoDeArticulo): string {
  if (perdida === 0) return cantidadDe(usada, unidad);
  const genero = losDe(unidad) === 'las' ? 'perdida' : 'perdido';
  return `${cantidadDe(usada, unidad)} y ${cantidadDe(perdida, unidad)} ${genero}${perdida === 10_000 ? '' : 's'}`;
}

const FALTA = 'Falta aprobar esta pérdida';
const OTRA_PERSONA =
  'La puede aprobar en Ajustes otra persona con permiso de aprobar, o el dueño nombrado de la empresa.';

export const faltaAprobar = ({ perdidas }: Pick<Lote, 'perdidas'>) =>
  perdidas.find((perdida) => perdida.estado === 'por_aprobar');

/** Mientras espera aprobación, se dice quién la puede dar: quien anotó solo si la empresa lo permite o es el dueño. */
export function textoDeLoPerdido(lote: Pick<Lote, 'perdidas'>, puedeAprobarla = false, salio = true): string {
  if (!faltaAprobar(lote)) return 'Lo perdido quedó anotado.';
  // Sin nada que haya salido no hay qué dejar de vender.
  const falta = salio ? `${FALTA}; mientras tanto no se puede vender.` : `${FALTA}.`;
  return puedeAprobarla ? falta : `${falta} ${OTRA_PERSONA}`;
}

export const tituloDelLote = ({ numero, recetaNombre }: LoteEnLista): string => `N.º ${numero} · ${recetaNombre}`;

type LoQueSalio = Pick<Lote, 'cantidadProducida' | 'cantidadDanada' | 'unidadNombre'> & {
  rinde?: Lote['rinde'];
  productos?: Lote['productos'];
};

/** Con varios productos: la lista de lo que salió; en la lista de lotes, sin ella, se dice lo usado en otro dato. */
export const salieronDe = (lote: LoQueSalio): string => {
  if (lote.rinde === 'varios') return lote.productos?.length ? productosEnUnaLinea(lote.productos) : 'nada';
  const buenos = cantidadCon(lote.cantidadProducida, lote.unidadNombre);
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
