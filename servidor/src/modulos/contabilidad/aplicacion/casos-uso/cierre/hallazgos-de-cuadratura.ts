import type {
  DiferenciaDeCuadratura,
  ResultadoDeCuadratura,
  SaldoSinEnlace,
} from '../../../dominio/cierre/cuadratura.js';
import { explicacionDeLoCorregido, type CorregidoDespues } from '../../../dominio/cierre/lo-corregido-despues.js';
import type { HallazgoDeCierre } from '../../../dominio/cierre/revision-de-cierre.js';
import { montoEnTexto, saldoLegible } from '../../../dominio/cierre/saldo-legible.js';
import { textoDeConciliatorias } from '../../../dominio/cierre/texto-de-conciliatorias.js';

/** Lo que puede explicar una diferencia y que la revisión ya contó. */
export interface ExplicacionesDeLaDiferencia {
  /** Partidas manuales del mes en cuentas de control. */
  manualesEnCuentasDeControl: number;
  /** Partidas automáticas del mes de un ejercicio anterior. */
  registrosTardios: number;
  /** Lo anterior al inicio que se corrigió después del corte (CT-ORI-h). */
  corregidos: readonly CorregidoDespues[];
}

interface ContextoDeCuadratura {
  etiquetas: ReadonlyMap<string, string>;
  explicaciones: ExplicacionesDeLaDiferencia;
  /** El último día del mes revisado. */
  corte: string;
}

function explicacion({ manualesEnCuentasDeControl, registrosTardios }: ExplicacionesDeLaDiferencia): string {
  const causas = [
    manualesEnCuentasDeControl > 0 ? `${manualesEnCuentasDeControl} partida(s) manual(es) en cuentas de control` : '',
    registrosTardios > 0 ? `${registrosTardios} registro(s) tardío(s) de un ejercicio anterior` : '',
  ].filter(Boolean);
  return causas.length === 0 ? '' : ` Puede explicarlo: ${causas.join(' y ')} este mes.`;
}

const etiquetaDe = ({ etiquetas }: ContextoDeCuadratura, cuentaId: string): string =>
  etiquetas.get(cuentaId) ?? cuentaId;

/** Cuánto no cuadra, contando lo que las conciliatorias ya explican. */
function loQueNoCuadra({ conciliatoriasCentavos, sinExplicarCentavos }: DiferenciaDeCuadratura): string {
  const monto = montoEnTexto(Math.abs(sinExplicarCentavos));
  if (conciliatoriasCentavos === 0) return `(diferencia de ${monto}).`;
  return `(quedan ${monto} sin explicar después de lo asentado en otra fecha).`;
}

function hallazgoDeDiferencia(diferencia: DiferenciaDeCuadratura, contexto: ContextoDeCuadratura): HallazgoDeCierre {
  const { cuentaId, auxiliaresCentavos, mayorCentavos, sinExplicarCentavos, modulos, documentos } = diferencia;
  const resto = { cuentaId, diferenciaCentavos: sinExplicarCentavos };
  const corregido = explicacionDeLoCorregido(contexto.explicaciones.corregidos, resto);
  return {
    ...(corregido ? { motivoPropuesto: corregido.motivoPropuesto } : {}),
    codigo: 'cuadratura_con_diferencia',
    nivel: 'pide_motivo',
    mensaje:
      `La cuenta ${etiquetaDe(contexto, cuentaId)} no cuadra con ${modulos.join(', ')}: el mayor dice ` +
      `${saldoLegible(mayorCentavos)} y los auxiliares ${saldoLegible(auxiliaresCentavos)} ` +
      loQueNoCuadra(diferencia) +
      textoDeConciliatorias(documentos, contexto.corte) +
      explicacion(contexto.explicaciones) +
      (corregido?.texto ?? ''),
  };
}

/** La cuenta que cuadra contando lo asentado en otra fecha: se avisa, sin pedir motivo. */
function hallazgoConciliado(comparada: DiferenciaDeCuadratura, contexto: ContextoDeCuadratura): HallazgoDeCierre {
  const { cuentaId, modulos, documentos } = comparada;
  return {
    codigo: 'cuadratura_con_conciliatorias',
    nivel: 'aviso',
    mensaje:
      `La cuenta ${etiquetaDe(contexto, cuentaId)} cuadra con ${modulos.join(', ')} contando lo asentado en otra fecha.` +
      textoDeConciliatorias(documentos, contexto.corte),
  };
}

function hallazgoSinEnlace({ modulo, rol, montoCentavos }: SaldoSinEnlace): HallazgoDeCierre {
  return {
    codigo: 'cuadratura_sin_enlace',
    nivel: 'aviso',
    mensaje: `${modulo} informa un saldo ${saldoLegible(montoCentavos)} del rol «${rol}», que no tiene cuenta enlazada: no se pudo cuadrar.`,
  };
}

/**
 * Las cuadraturas de cada cuenta de control contra lo que informan los módulos: `pide_motivo` por lo que queda sin
 * explicar y `aviso` por lo explicado con partidas asentadas en otra fecha.
 */
export function hallazgosDeCuadratura(
  resultado: ResultadoDeCuadratura,
  contexto: ContextoDeCuadratura,
): HallazgoDeCierre[] {
  const conciliadas = resultado.comparadas.filter(
    ({ sinExplicarCentavos, documentos }) => sinExplicarCentavos === 0 && documentos.length > 0,
  );
  return [
    ...resultado.diferencias.map((diferencia) => hallazgoDeDiferencia(diferencia, contexto)),
    ...conciliadas.map((comparada) => hallazgoConciliado(comparada, contexto)),
    ...resultado.sinEnlace.map(hallazgoSinEnlace),
  ];
}
