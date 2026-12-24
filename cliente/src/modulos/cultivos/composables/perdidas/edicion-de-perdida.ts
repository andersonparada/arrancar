import { sinMiles } from '@/modulos/core/utilidades/numero-escrito';
import { textoONulo } from '@/modulos/core/utilidades/edicion';
import type { ParcelaDeCiclo } from '../../servicios/ciclos.api';
import type { CausaDePerdida, DatosDePerdida, SoporteDePerdida } from '../../servicios/perdidas.api';
import { numeroDeCantidad } from '../aplicaciones/calculos-de-aplicacion';
import {
  SuperficieNoConvertible,
  aCentesimasDeM2,
  centesimasATexto,
  type FactoresDeSuperficie,
  type UnidadDeSuperficie,
} from '../superficie/edicion-de-superficie';

/** Una parcela del ciclo mientras se escribe: si se afectó, y si fue toda o solo una parte. */
export interface ParcelaEnEdicion {
  parcelaId: string;
  texto: string;
  areaSembradaM2: string;
  elegida: boolean;
  /** Solo una parte de la parcela: se escribe cuánto. Si no, se cuenta toda la parcela sembrada. */
  parcial: boolean;
  cifra: string;
}

/** Lo que muestra el formulario de registrar una pérdida. */
export interface EdicionDePerdida {
  cicloId: string | null;
  fecha: string;
  causa: CausaDePerdida | null;
  detalle: string;
  parcelas: ParcelaEnEdicion[];
  areaUnidad: UnidadDeSuperficie;
  /** `monto` solo lo usa quien puede ver los costos. */
  modo: 'porcentaje' | 'monto';
  porcentaje: string;
  monto: string;
  soporte: SoporteDePerdida;
  referenciaDelSoporte: string;
}

/** Las medidas de la empresa para convertir lo escrito a m². */
export interface ContextoDePerdida {
  factores: FactoresDeSuperficie;
  varasPorLadoDeCuerda: number;
}

/** Una pérdida nueva en la fecha dada. */
export const perdidaNueva = (
  fecha: string,
  inicial: { cicloId?: string | null; areaUnidad?: UnidadDeSuperficie } = {},
): EdicionDePerdida => ({
  cicloId: inicial.cicloId ?? null,
  fecha,
  causa: null,
  detalle: '',
  parcelas: [],
  areaUnidad: inicial.areaUnidad ?? 'manzana',
  modo: 'porcentaje',
  porcentaje: '',
  monto: '',
  soporte: 'ninguno',
  referenciaDelSoporte: '',
});

/** Lo que se necesita de una parcela del ciclo para marcarla como afectada. */
export type ParcelaParaElegir = Pick<
  ParcelaDeCiclo,
  'parcelaId' | 'parcelaCodigo' | 'parcelaNombre' | 'areaSembradaM2'
>;

/** Las parcelas de un ciclo para marcar cuáles se afectaron; con una sola ya viene marcada. */
export const parcelasParaElegir = (parcelas: ParcelaParaElegir[]): ParcelaEnEdicion[] =>
  [...parcelas]
    .sort((a, b) => a.parcelaCodigo.localeCompare(b.parcelaCodigo, 'es'))
    .map((parcela) => ({
      parcelaId: parcela.parcelaId,
      texto: `${parcela.parcelaCodigo} · ${parcela.parcelaNombre}`,
      areaSembradaM2: parcela.areaSembradaM2,
      elegida: parcelas.length === 1,
      parcial: false,
      cifra: '',
    }));

/** Los m² de una parte de la parcela, con dos decimales; `null` si lo escrito no se puede convertir. */
export function metrosDeUnaParte(parcela: ParcelaEnEdicion, edicion: EdicionDePerdida, contexto: ContextoDePerdida) {
  try {
    const origen = { unidad: edicion.areaUnidad, varasPorLadoDeCuerda: contexto.varasPorLadoDeCuerda };
    return centesimasATexto(aCentesimasDeM2(parcela.cifra, origen, contexto.factores));
  } catch (error) {
    if (error instanceof SuperficieNoConvertible) return null;
    throw error;
  }
}

const afectadas = (edicion: EdicionDePerdida) => edicion.parcelas.filter(({ elegida }) => elegida);

const comoDecimal = (texto: string): string | null => textoONulo(sinMiles(texto));

/** Lo perdido según el modo elegido: el porcentaje o el monto, uno solo. */
const loPerdidoParaEnviar = (edicion: EdicionDePerdida) =>
  edicion.modo === 'monto'
    ? { porcentaje: null, monto: comoDecimal(edicion.monto) }
    : { porcentaje: comoDecimal(edicion.porcentaje), monto: null };

/** Lo que se manda al servidor: el porcentaje o el monto según el modo, uno solo. */
export function datosDePerdida(edicion: EdicionDePerdida, contexto: ContextoDePerdida): DatosDePerdida {
  return {
    cicloId: edicion.cicloId ?? '',
    fecha: edicion.fecha,
    causa: edicion.causa ?? 'otra',
    detalle: textoONulo(edicion.detalle),
    parcelas: afectadas(edicion).map((parcela) => ({
      parcelaId: parcela.parcelaId,
      superficieM2: parcela.parcial ? (metrosDeUnaParte(parcela, edicion, contexto) ?? '') : parcela.areaSembradaM2,
    })),
    ...loPerdidoParaEnviar(edicion),
    soporte: edicion.soporte,
    referenciaDelSoporte: textoONulo(edicion.referenciaDelSoporte),
  };
}

function faltaEnLasParcelas(edicion: EdicionDePerdida, contexto: ContextoDePerdida): string | null {
  const elegidas = afectadas(edicion);
  if (!elegidas.length) return 'Marque al menos una parcela afectada.';
  const malaParte = elegidas.find(
    (parcela) => parcela.parcial && metrosDeUnaParte(parcela, edicion, contexto) === null,
  );
  return malaParte ? `Parcela ${malaParte.texto}: escriba cuánta superficie se perdió, mayor que cero.` : null;
}

function faltaEnLoPerdido(edicion: EdicionDePerdida): string | null {
  const escrito = edicion.modo === 'monto' ? edicion.monto : edicion.porcentaje;
  const cifra = numeroDeCantidad(escrito);
  if (cifra === null) return edicion.modo === 'monto' ? 'Escriba el monto perdido.' : 'Escriba el porcentaje perdido.';
  return edicion.modo === 'porcentaje' && cifra > 100 ? 'El porcentaje no puede pasar de 100.' : null;
}

/** Lo que falta para poder guardar, en palabras del operador; `null` si ya se puede. */
export function faltaParaGuardar(edicion: EdicionDePerdida, contexto: ContextoDePerdida): string | null {
  if (!edicion.cicloId) return 'Elija el ciclo.';
  if (!edicion.causa) return 'Elija la causa de la pérdida.';
  if (edicion.causa === 'otra' && !edicion.detalle.trim()) return 'Con la causa «otra», explique qué pasó.';
  return faltaEnLasParcelas(edicion, contexto) ?? faltaEnLoPerdido(edicion);
}
