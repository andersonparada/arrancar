import { TipoDeCambio } from '../../core/compartido/dominio/tipo-de-cambio.js';
import type { PartidaEnMonedaExtranjera } from '../../core/contratos/multimoneda.contratos.js';
import { PartidaNoMonetaria, TipoDeCierreFaltante } from './errores.js';
import { diaAnterior } from './metodos/hechos-de-partida.js';
import { MetodoAcumulativo } from './metodos/metodo-acumulativo.js';
import { MetodoConReversion } from './metodos/metodo-con-reversion.js';
import type { MetodoDeDiferencial, NombreDelMetodo, TiposDeLaMoneda } from './metodos/metodo-de-diferencial.js';

/** Una partida con su diferencial del mes, en quetzales (positivo es ganancia). */
export interface LineaDeDiferencial {
  modulo: string;
  recurso: string;
  registroId: string;
  descripcion: string;
  ruta: string | null;
  moneda: string;
  naturaleza: PartidaEnMonedaExtranjera['naturaleza'];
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

function lineaDe(partida: PartidaEnMonedaExtranjera, entrada: EntradaDelDiferencial): LineaDeDiferencial {
  const tipos = tiposDe(partida, entrada);
  const resultado = METODOS[entrada.metodo].calcular({ partida, tipos, desde: entrada.desde });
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
    tipoDeCierre: partida.forma === 'realizado' ? null : tipos.cierre.valor,
    resultadoCentavos: resultado.realizadoCentavos + resultado.noRealizadoCentavos + resultado.reversionCentavos,
  };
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
  return entrada.partidas.filter((partida) => !estaVacia(partida)).map((partida) => lineaDe(partida, entrada));
}
