import { informanteDe } from './auxiliares-de-la-apertura.js';
import type { LineaPlanificada } from './plan-de-hecho.js';

/**
 * Cómo cuenta el módulo lo anulado: `por_fecha`, el registro cuenta hasta el día antes de anularlo; `retroactiva`, lo
 * olvida en todos los cortes.
 */
export type ClaseDeAnulacion = 'por_fecha' | 'retroactiva';

/** Cuándo se anuló respecto del inicio contable (F) y del armado de la apertura. */
export interface MomentoDeLaAnulacion {
  desdeElInicio: boolean;
  despuesDeArmar: boolean;
}

/** Si la apertura trae todavía lo que se anuló: si no, ya lo trae como quedó y no hay nada que corregir. */
export const laAperturaLoTrae = (
  clase: ClaseDeAnulacion,
  { desdeElInicio, despuesDeArmar }: MomentoDeLaAnulacion,
): boolean => despuesDeArmar || (clase === 'por_fecha' && desdeElInicio);

/** Una línea de la partida contraria antes de saber si va a su cuenta o a la transitoria. */
export interface CandidataDeContraria {
  /** La línea como va a su cuenta. */
  linea: LineaPlanificada;
  /** La apertura no la trajo ahí aunque su módulo haya informado. */
  fueraDeSuCuenta?: boolean;
  /** El contador la puso en su cuenta en la apertura, aunque ningún módulo informe ese rol. */
  enSuCuenta?: boolean;
  /** Cómo va a la transitoria: el concepto (con el origen y el monto, la llave para compensar) y qué dice. */
  porRegularizar: { concepto: string; descripcion: string; sinInformar?: string };
}

/** Qué dijeron los módulos al armar y cuál es el destino del documento (quien informa lo que está por asignar). */
export interface LoQueSeInformo {
  modulos: ReadonlySet<string>;
  destino: string;
}

export type Contraria = { tipo: 'por_revisar' } | { tipo: 'partida'; lineas: LineaPlanificada[] };

interface Resuelta {
  linea: LineaPlanificada;
  llave: string | null;
}

/** @throws RolSinClaseEnLaApertura si el rol no dice quién lo informa. */
function vaASuCuenta(candidata: CandidataDeContraria, informado: LoQueSeInformo): boolean {
  const { linea, fueraDeSuCuenta, enSuCuenta } = candidata;
  if (enSuCuenta) return true;
  const informante = informanteDe(linea.rol);
  if (fueraDeSuCuenta || informante.tipo === 'nadie' || informante.tipo === 'paso_pendiente') return false;
  if (informante.tipo === 'contador') return true;
  return informado.modulos.has(informante.tipo === 'destino' ? informado.destino : informante.modulo);
}

/** El módulo dueño del rol, si no informó en esa apertura. */
function sinInformante({ linea }: CandidataDeContraria, { modulos, destino }: LoQueSeInformo): boolean {
  const informante = informanteDe(linea.rol);
  if (informante.tipo === 'destino') return !modulos.has(destino);
  return informante.tipo === 'modulo' && !modulos.has(informante.modulo);
}

function porRegularizar(candidata: CandidataDeContraria, informado: LoQueSeInformo): Resuelta {
  const { linea, porRegularizar: datos } = candidata;
  const { debe, haber } = linea;
  const sinInformar = sinInformante(candidata, informado) ? datos.sinInformar : undefined;
  return {
    linea: { rol: 'apertura_por_regularizar', debe, haber, descripcion: sinInformar ?? datos.descripcion },
    llave: `${datos.concepto}|${debe + haber}`,
  };
}

/** Solo se compensan dos líneas opuestas de la transitoria con la misma llave; las demás conservan la suya. */
function compensadas(resueltas: readonly Resuelta[]): LineaPlanificada[] {
  const quedan = [...resueltas];
  for (const una of resueltas) {
    if (!una.llave || !quedan.includes(una)) continue;
    const otra = quedan.find((q) => q.llave === una.llave && q.linea.debe === una.linea.haber && q !== una);
    if (!otra) continue;
    quedan.splice(quedan.indexOf(una), 1);
    quedan.splice(quedan.indexOf(otra), 1);
  }
  return quedan.map(({ linea }) => linea);
}

/**
 * La partida que quita lo que la apertura trajo: cada línea va a su cuenta si la apertura trajo ese saldo; si no, a la
 * transitoria. Si ninguna va a su cuenta, solo el contador sabe dónde quedó: queda por revisar. También si alguna es de
 * un saldo que ningún paso sabe corregir todavía (el material de una obra): la partida entera la hace el contador.
 */
export function partidaContraria(candidatas: readonly CandidataDeContraria[], informado: LoQueSeInformo): Contraria {
  const conMonto = candidatas.filter(({ linea }) => linea.debe > 0 || linea.haber > 0);
  if (conMonto.some(({ linea }) => informanteDe(linea.rol).tipo === 'paso_pendiente')) return { tipo: 'por_revisar' };
  let enSuCuenta = 0;
  const resueltas = conMonto.map((candidata): Resuelta => {
    if (!vaASuCuenta(candidata, informado)) return porRegularizar(candidata, informado);
    enSuCuenta += 1;
    return { linea: candidata.linea, llave: null };
  });
  return enSuCuenta === 0 ? { tipo: 'por_revisar' } : { tipo: 'partida', lineas: compensadas(resueltas) };
}
