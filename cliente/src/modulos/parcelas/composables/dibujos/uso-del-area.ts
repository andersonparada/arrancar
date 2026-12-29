/** De un dibujo a una medición (§5 del diseño): qué se envía según lo que se caminó. Sin Vue. */
import type { Dibujo } from '../../servicios/dibujos.api';
import type { Medicion } from '../../servicios/mediciones.api';
import type { DatosDeMedicion } from '../../servicios/parcelas.api';
import {
  SuperficieNoConvertible,
  aCentesimasDeM2,
  centesimasATexto,
  textoACentesimas,
  type UnidadDeSuperficie,
} from '../superficie/edicion-de-superficie';
import type { AjustesDeSuperficie } from '../superficie/unidades-de-superficie';

export type QueSeCamino = 'total' | 'util' | 'plano';

export interface EdicionDeArea {
  que: QueSeCamino;
  vigenteDesde: string;
  /** Lo que se pide solo cuando hace falta, en la unidad de la empresa. */
  total: string;
  util: string;
  /** La cifra impresa en el plano del agrimensor. */
  impresa: string;
}

export interface ContextoDeArea {
  dibujo: Dibujo;
  rige: Medicion | null;
  ajustes: AjustesDeSuperficie;
}

export interface PlanDeArea {
  /** Qué falta escribir: nada, la útil o el total. */
  pide: 'util' | 'total' | 'impresa' | null;
  totalM2: string | null;
  utilM2: string | null;
  datos: DatosDeMedicion | null;
  avisos: string[];
}

/** Un dibujo de archivo o de tabla viene de un plano: manda la cifra impresa. */
export const vieneDePlano = ({ metodo }: Dibujo): boolean => metodo === 'archivo' || metodo === 'tabla';

export const edicionDeAreaNueva = (dibujo: Dibujo, hoy: string): EdicionDeArea => ({
  que: vieneDePlano(dibujo) ? 'plano' : 'total',
  vigenteDesde: hoy,
  total: '',
  util: '',
  impresa: '',
});

/** Las centésimas de m² de lo escrito en la unidad de la empresa; `null` si todavía no es una cifra. */
function escrito(cifra: string, { factores, unidadParaMostrar, varasPorLadoDeCuerda }: AjustesDeSuperficie) {
  if (!cifra.trim()) return null;
  const origen = {
    unidad: unidadParaMostrar as UnidadDeSuperficie,
    varasPorLadoDeCuerda: unidadParaMostrar === 'cuerda' ? varasPorLadoDeCuerda : null,
  };
  try {
    return aCentesimasDeM2(cifra, origen, factores);
  } catch (error) {
    if (error instanceof SuperficieNoConvertible) return null;
    throw error;
  }
}

interface Cifras {
  total: number;
  util: number;
  fuente: DatosDeMedicion['fuente'];
  documento: string | null;
}

const sinDatos = (pide: PlanDeArea['pide'], avisos: string[] = []): PlanDeArea => ({
  pide,
  totalM2: null,
  utilM2: null,
  datos: null,
  avisos,
});

function plan(
  { total, util, fuente, documento }: Cifras,
  { dibujo }: ContextoDeArea,
  edicion: EdicionDeArea,
): PlanDeArea {
  if (util > total) return sinDatos(null, ['La útil no puede ser mayor que el total.']);
  const totalM2 = centesimasATexto(total);
  const utilM2 = centesimasATexto(util);
  const datos: DatosDeMedicion = {
    vigenteDesde: edicion.vigenteDesde,
    fuente,
    cantidadOriginal: totalM2,
    unidadOriginal: 'm2',
    varasPorLadoDeCuerda: null,
    cantidadUtil: util === total ? null : utilM2,
    documento,
    dibujoId: dibujo.id,
  };
  return { pide: null, totalM2, utilM2, datos, avisos: [] };
}

/** La útil se queda como estaba si cabe (nunca sube sola); sin medición previa es igual al total; si no cabe, se pide. */
function conTotal(
  { total, fuente }: Pick<Cifras, 'total' | 'fuente'>,
  contexto: ContextoDeArea,
  edicion: EdicionDeArea,
) {
  const previa = contexto.rige ? textoACentesimas(contexto.rige.superficieUtilM2) : total;
  const util = previa <= total ? previa : escrito(edicion.util, contexto.ajustes);
  if (util === null) return sinDatos('util');
  const resultado = plan({ total, util, fuente, documento: null }, contexto, edicion);
  return previa > total ? { ...resultado, pide: 'util' as const } : resultado;
}

/** Lo sembrado: el total, la fuente y el documento de la que rige no cambian, para que el plano no pierda su lugar. */
function soloLoSembrado(area: number, contexto: ContextoDeArea, edicion: EdicionDeArea): PlanDeArea {
  const { rige } = contexto;
  if (rige) {
    const total = textoACentesimas(rige.superficieTotalM2);
    return plan({ total, util: area, fuente: rige.fuente, documento: rige.documento }, contexto, edicion);
  }
  const total = escrito(edicion.total, contexto.ajustes);
  if (total === null) return sinDatos('total');
  const resultado = plan({ total, util: area, fuente: 'gps', documento: null }, contexto, edicion);
  return { ...resultado, pide: 'total' };
}

/** El archivo del agrimensor: la cifra impresa, con aviso si difiere del dibujo más de 1 %. */
function delPlano(area: number, contexto: ContextoDeArea, edicion: EdicionDeArea): PlanDeArea {
  const impresa = escrito(edicion.impresa, contexto.ajustes);
  if (impresa === null) return sinDatos('impresa');
  const resultado = conTotal({ total: impresa, fuente: 'plano_topografico' }, contexto, edicion);
  if (Math.abs(impresa - area) <= area * 0.01) return resultado;
  return { ...resultado, avisos: [...resultado.avisos, 'La cifra del plano difiere del dibujo en más de 1 %.'] };
}

export function planDeArea(edicion: EdicionDeArea, contexto: ContextoDeArea): PlanDeArea {
  const area = textoACentesimas(contexto.dibujo.areaCalculadaM2);
  if (edicion.que === 'plano') return delPlano(area, contexto, edicion);
  if (edicion.que === 'util') return soloLoSembrado(area, contexto, edicion);
  return conTotal({ total: area, fuente: 'gps' }, contexto, edicion);
}
