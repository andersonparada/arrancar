import { errorDeCifra } from '@/modulos/core/utilidades/cifra-escrita';
import { textoONulo } from '@/modulos/core/utilidades/edicion';
import type { DatosDeAplicacion } from '../../servicios/aplicaciones.api';
import {
  SuperficieNoConvertible,
  aCentesimasDeM2,
  centesimasATexto,
  type FactoresDeSuperficie,
  type UnidadDeSuperficie,
} from '../superficie/edicion-de-superficie';
import { numeroDeCantidad } from './calculos-de-aplicacion';

/** Un insumo mientras se escribe: lo elegido de la bodega (`artículo|lote`) y la cantidad. */
export interface InsumoEnEdicion {
  clave: number;
  existencia: string | null;
  cantidad: string;
}

/** Lo que muestra el formulario de aplicar insumos. */
export interface EdicionDeAplicacion {
  cicloId: string | null;
  /** La labor ya registrada de la que salen los insumos; da el rubro. */
  laborId: string | null;
  /** Sin labor, el tipo de labor que da el rubro de costo. */
  tipoDeLaborId: string | null;
  parcelaId: string | null;
  fecha: string;
  bodegaId: string | null;
  renglones: InsumoEnEdicion[];
  aplicador: string;
  responsableTecnico: string;
  areaCifra: string;
  areaUnidad: UnidadDeSuperficie;
  observaciones: string;
}

/** Lo que hace falta de afuera para armar lo que se manda. */
export interface ContextoDeAplicacion {
  /** El rubro del tipo de labor elegido (solo cuando no hay labor). */
  rubroDelTipo: string | null;
  factores: FactoresDeSuperficie;
  varasPorLadoDeCuerda: number;
}

const SEPARADOR = '|';

/** La clave que identifica una fila de existencias: el artículo y su lote. */
export const claveDeExistencia = ({ articuloId, loteId }: { articuloId: string; loteId: string | null }): string =>
  `${articuloId}${SEPARADOR}${loteId ?? ''}`;

/** El artículo y el lote de una clave de existencia. */
export function partirClave(clave: string): { articuloId: string; loteId: string | null } {
  const [articuloId = '', loteId = ''] = clave.split(SEPARADOR);
  return { articuloId, loteId: loteId || null };
}

/** Un insumo nuevo, sin elegir. */
export const insumoNuevo = (clave: number): InsumoEnEdicion => ({ clave, existencia: null, cantidad: '' });

/** Una aplicación nueva en la fecha dada y, si ya se sabe, en el ciclo y la bodega dados. */
export const aplicacionNueva = (
  fecha: string,
  inicial: { cicloId?: string | null; bodegaId?: string | null; areaUnidad?: UnidadDeSuperficie } = {},
): EdicionDeAplicacion => ({
  cicloId: inicial.cicloId ?? null,
  laborId: null,
  tipoDeLaborId: null,
  parcelaId: null,
  fecha,
  bodegaId: inicial.bodegaId ?? null,
  renglones: [insumoNuevo(1)],
  aplicador: '',
  responsableTecnico: '',
  areaCifra: '',
  areaUnidad: inicial.areaUnidad ?? 'manzana',
  observaciones: '',
});

/** «Otra igual»: conserva ciclo, parcela, fecha, bodega, tipo, aplicador y área; los insumos vuelven a empezar. */
export const otraIgual = (anterior: EdicionDeAplicacion): EdicionDeAplicacion => ({
  ...aplicacionNueva(anterior.fecha, anterior),
  parcelaId: anterior.parcelaId,
  tipoDeLaborId: anterior.tipoDeLaborId,
  laborId: anterior.laborId,
  aplicador: anterior.aplicador,
  responsableTecnico: anterior.responsableTecnico,
  areaCifra: anterior.areaCifra,
});

/** Las centésimas de m² de lo escrito en el área; `null` si está vacía o no se puede convertir. */
function areaEnCentesimas(edicion: EdicionDeAplicacion, contexto: ContextoDeAplicacion): number | null {
  if (!edicion.areaCifra.trim()) return null;
  const origen = { unidad: edicion.areaUnidad, varasPorLadoDeCuerda: contexto.varasPorLadoDeCuerda };
  try {
    return aCentesimasDeM2(edicion.areaCifra, origen, contexto.factores);
  } catch (error) {
    if (error instanceof SuperficieNoConvertible) return null;
    throw error;
  }
}

/** Los m² de lo escrito en el área; `null` si está vacía o no se puede convertir. */
export function areaEnMetros(edicion: EdicionDeAplicacion, contexto: ContextoDeAplicacion): number | null {
  const centesimas = areaEnCentesimas(edicion, contexto);
  return centesimas === null ? null : centesimas / 100;
}

function areaDeEnvio(edicion: EdicionDeAplicacion, contexto: ContextoDeAplicacion): string | null {
  const centesimas = areaEnCentesimas(edicion, contexto);
  return centesimas === null ? null : centesimasATexto(centesimas);
}

/** Los insumos completos (con artículo y cantidad). */
const insumosElegidos = (edicion: EdicionDeAplicacion) =>
  edicion.renglones.filter(({ existencia, cantidad }) => existencia && numeroDeCantidad(cantidad) !== null);

/** Lo que se manda al servidor: sin labor, el rubro es el del tipo elegido; con labor, lo toma de ella. */
export function datosDeAplicacion(edicion: EdicionDeAplicacion, contexto: ContextoDeAplicacion): DatosDeAplicacion {
  return {
    cicloId: edicion.cicloId ?? '',
    laborId: edicion.laborId,
    parcelaId: edicion.parcelaId,
    fecha: edicion.fecha,
    bodegaId: edicion.bodegaId ?? '',
    rubroId: edicion.laborId ? null : contexto.rubroDelTipo,
    aplicador: textoONulo(edicion.aplicador),
    responsableTecnico: textoONulo(edicion.responsableTecnico),
    areaTratadaM2: areaDeEnvio(edicion, contexto),
    observaciones: textoONulo(edicion.observaciones),
    renglones: insumosElegidos(edicion).map(({ existencia, cantidad }) => ({
      ...partirClave(existencia ?? ''),
      cantidad: (numeroDeCantidad(cantidad) ?? 0).toFixed(4),
      unidadId: null,
    })),
  };
}

function faltaEnLosInsumos(edicion: EdicionDeAplicacion): string | null {
  const escritos = edicion.renglones.filter(({ existencia, cantidad }) => existencia || cantidad.trim());
  if (!escritos.length) return 'Elija al menos un insumo de la bodega.';
  if (escritos.some(({ existencia }) => !existencia)) return 'Elija el insumo de cada renglón o quite el renglón.';
  if (escritos.some(({ cantidad }) => numeroDeCantidad(cantidad) === null))
    return 'Escriba la cantidad de cada insumo, mayor que cero.';
  const conDecimalesDeMas = escritos.map(({ cantidad }) => errorDeCifra(cantidad, 4)).find(Boolean);
  if (conDecimalesDeMas) return `Revise la cantidad de un insumo. ${conDecimalesDeMas}`;
  const claves = escritos.map(({ existencia }) => existencia);
  return new Set(claves).size < claves.length
    ? 'Un insumo está repetido: junte las cantidades en un solo renglón.'
    : null;
}

/** Lo que falta para poder guardar, en palabras del operador; `null` si ya se puede. */
export function faltaParaGuardar(edicion: EdicionDeAplicacion, contexto: ContextoDeAplicacion): string | null {
  if (!edicion.cicloId) return 'Elija el ciclo.';
  if (!edicion.bodegaId) return 'Elija la bodega de la que salen los insumos.';
  if (!edicion.laborId && !contexto.rubroDelTipo)
    return 'Elija qué se aplica (fumigación, abonado…) o la labor de la que salen.';
  if (edicion.areaCifra.trim() && areaEnMetros(edicion, contexto) === null)
    return 'El área tratada no se puede convertir: revise la cifra y la unidad.';
  return faltaEnLosInsumos(edicion);
}
