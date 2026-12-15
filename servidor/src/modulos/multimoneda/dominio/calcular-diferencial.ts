import { TipoDeCambio } from '../../core/compartido/dominio/tipo-de-cambio.js';
import type { PartidaEnMonedaExtranjera } from '../../core/contratos/multimoneda.contratos.js';
import { PartidaNoMonetaria, TipoDeCierreFaltante } from './errores.js';
import { diaAnterior } from './metodos/hechos-de-partida.js';
import { MetodoAcumulativo } from './metodos/metodo-acumulativo.js';
import { MetodoConReversion } from './metodos/metodo-con-reversion.js';
import type {
  MetodoDeDiferencial,
  NombreDelMetodo,
  ResultadoDeCalculo,
  TiposDeLaMoneda,
} from './metodos/metodo-de-diferencial.js';
import { sinLaAnulacion } from './reversion-por-anulacion.js';

/**
 * Lo que es la línea: la de la partida o, aparte, la reversión que deja anular un documento con saldo (U-3: el
 * diferencial acumulado de los meses anteriores se deshace al valor original; esa línea no lleva sugerencia fiscal).
 */
export type NaturalezaDeLaLinea = PartidaEnMonedaExtranjera['naturaleza'] | 'reversion_por_anulacion';

/** Una partida con su diferencial del mes, en quetzales (positivo es ganancia). */
export interface LineaDeDiferencial {
  modulo: string;
  recurso: string;
  registroId: string;
  descripcion: string;
  ruta: string | null;
  moneda: string;
  naturaleza: NaturalezaDeLaLinea;
  sentido: PartidaEnMonedaExtranjera['sentido'];
  saldoAlInicioCentavos: number;
  saldoAlFinalCentavos: number;
  baseEnQuetzalesCentavos: number;
  /** El tipo de cierre usado (texto decimal); `null` en un realizado puntual, que no se revalúa. */
  tipoDeCierre: string | null;
  realizadoCentavos: number;
  noRealizadoCentavos: number;
  /** Solo con C: la reversión del no realizado del cierre anterior (§8.3); con B es cero. */
  reversionCentavos: number;
  /** Efecto del mes: realizado más no realizado más reversión. */
  resultadoCentavos: number;
}

export interface EntradaDelDiferencial {
  metodo: NombreDelMetodo;
  partidas: readonly PartidaEnMonedaExtranjera[];
  /** Los tipos de inicio y de cierre de cada moneda que tiene partidas revaluables. */
  tipos: ReadonlyMap<string, TiposDeLaMoneda>;
  /** Primer día del mes (`AAAA-MM-DD`). */
  desde: string;
}

const METODOS: Record<NombreDelMetodo, MetodoDeDiferencial> = {
  acumulativo: new MetodoAcumulativo(),
  reversion: new MetodoConReversion(),
};

/** Un realizado puntual no se revalúa: no necesita tipos, pero el cálculo común los pide. */
const SIN_TIPOS: TiposDeLaMoneda = { inicio: null, cierre: TipoDeCambio.UNO };

/** La partida no tuvo ninguna actividad ni saldo en el mes: no sale en el reporte. */
function estaVacia(partida: PartidaEnMonedaExtranjera): boolean {
  return (
    partida.forma !== 'realizado' &&
    partida.saldoAlInicioCentavos === 0 &&
    partida.saldoAlFinalCentavos === 0 &&
    (partida.liquidaciones?.length ?? 0) === 0 &&
    (partida.movimientosEnQuetzalesCentavos ?? 0) === 0
  );
}

function tiposDe(partida: PartidaEnMonedaExtranjera, entrada: EntradaDelDiferencial): TiposDeLaMoneda {
  if (partida.forma === 'realizado') return SIN_TIPOS;
  const tipos = entrada.tipos.get(partida.moneda);
  if (!tipos) throw new TipoDeCierreFaltante(partida.moneda, diaAnterior(entrada.desde));
  return tipos;
}

function resultadoDe(partida: PartidaEnMonedaExtranjera, entrada: EntradaDelDiferencial): ResultadoDeCalculo {
  return METODOS[entrada.metodo].calcular({ partida, tipos: tiposDe(partida, entrada), desde: entrada.desde });
}

function armarLinea(
  partida: PartidaEnMonedaExtranjera,
  entrada: EntradaDelDiferencial,
  resultado: ResultadoDeCalculo,
): LineaDeDiferencial {
  return {
    modulo: partida.modulo,
    recurso: partida.recurso,
    registroId: partida.registroId,
    descripcion: partida.descripcion,
    ruta: partida.ruta,
    moneda: partida.moneda,
    naturaleza: partida.naturaleza,
    sentido: partida.sentido,
    saldoAlInicioCentavos: partida.saldoAlInicioCentavos,
    saldoAlFinalCentavos: partida.saldoAlFinalCentavos,
    ...resultado,
    tipoDeCierre: partida.forma === 'realizado' ? null : tiposDe(partida, entrada).cierre.valor,
    resultadoCentavos: resultado.realizadoCentavos + resultado.noRealizadoCentavos + resultado.reversionCentavos,
  };
}

/** La línea aparte de la reversión por anulación: solo el realizado de esa liquidación, sin saldos ni base. */
function lineaDeLaReversion(principal: LineaDeDiferencial, realizadoCentavos: number): LineaDeDiferencial {
  return {
    ...principal,
    naturaleza: 'reversion_por_anulacion',
    saldoAlInicioCentavos: 0,
    saldoAlFinalCentavos: 0,
    baseEnQuetzalesCentavos: 0,
    realizadoCentavos,
    noRealizadoCentavos: 0,
    reversionCentavos: 0,
    resultadoCentavos: realizadoCentavos,
  };
}

/**
 * Las líneas de una partida: una, o dos si el documento se anuló con saldo en el mes. Lo realizado por la liquidación de
 * clase `anulacion` (que deshace el diferencial acumulado de los meses anteriores) sale en su propia línea de naturaleza
 * «reversión por anulación»; la suma de las dos es el resultado de la partida.
 */
function lineasDe(partida: PartidaEnMonedaExtranjera, entrada: EntradaDelDiferencial): LineaDeDiferencial[] {
  const sinAnulacion = sinLaAnulacion(partida);
  const total = resultadoDe(partida, entrada);
  if (!sinAnulacion) return [armarLinea(partida, entrada, total)];
  const realizadoSinLaAnulacion = resultadoDe(sinAnulacion, entrada).realizadoCentavos;
  const principal = armarLinea(partida, entrada, { ...total, realizadoCentavos: realizadoSinLaAnulacion });
  const reversion = total.realizadoCentavos - realizadoSinLaAnulacion;
  return reversion === 0 ? [principal] : [principal, lineaDeLaReversion(principal, reversion)];
}

/**
 * El diferencial cambiario del mes de cada partida, con el método de la empresa (§8.3). Es el **único lugar con la
 * fórmula**: los módulos informan hechos y este cálculo los convierte en ganancia o pérdida.
 * @throws PartidaNoMonetaria si una partida no es monetaria.
 * @throws PartidaIncoherente si los hechos de una partida no cuadran.
 * @throws TipoDeCierreFaltante si falta el tipo de una moneda.
 */
export function calcularDiferencial(entrada: EntradaDelDiferencial): LineaDeDiferencial[] {
  for (const partida of entrada.partidas) {
    if (partida.monetaria !== true) throw new PartidaNoMonetaria(partida.descripcion);
  }
  return entrada.partidas.filter((partida) => !estaVacia(partida)).flatMap((partida) => lineasDe(partida, entrada));
}
