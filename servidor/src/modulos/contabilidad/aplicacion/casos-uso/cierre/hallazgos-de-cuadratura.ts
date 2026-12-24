import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type {
  DiferenciaDeCuadratura,
  ResultadoDeCuadratura,
  SaldoSinEnlace,
} from '../../../dominio/cierre/cuadratura.js';
import { explicacionDeLoCorregido, type CorregidoDespues } from '../../../dominio/cierre/lo-corregido-despues.js';
import type { HallazgoDeCierre } from '../../../dominio/cierre/revision-de-cierre.js';

const quetzales = (centavos: number) => `Q ${deCentavos(centavos)}`;

/** Lo que puede explicar una diferencia y que la revisión ya contó. */
export interface ExplicacionesDeLaDiferencia {
  /** Partidas manuales del mes en cuentas de control. */
  manualesEnCuentasDeControl: number;
  /** Partidas automáticas del mes de un ejercicio anterior. */
  registrosTardios: number;
  /** Lo anterior al inicio que se corrigió después del corte (CT-ORI-h). */
  corregidos: readonly CorregidoDespues[];
}

function explicacion({ manualesEnCuentasDeControl, registrosTardios }: ExplicacionesDeLaDiferencia): string {
  const causas = [
    manualesEnCuentasDeControl > 0 ? `${manualesEnCuentasDeControl} partida(s) manual(es) en cuentas de control` : '',
    registrosTardios > 0 ? `${registrosTardios} registro(s) tardío(s) de un ejercicio anterior` : '',
  ].filter(Boolean);
  return causas.length === 0 ? '' : ` Puede explicarlo: ${causas.join(' y ')} este mes.`;
}

function hallazgoDeDiferencia(
  diferencia: DiferenciaDeCuadratura,
  contexto: { etiqueta: string; explicaciones: ExplicacionesDeLaDiferencia },
): HallazgoDeCierre {
  const { auxiliaresCentavos, mayorCentavos, diferenciaCentavos, modulos } = diferencia;
  const corregido = explicacionDeLoCorregido(contexto.explicaciones.corregidos, diferencia);
  return {
    ...(corregido ? { motivoPropuesto: corregido.motivoPropuesto } : {}),
    codigo: 'cuadratura_con_diferencia',
    nivel: 'pide_motivo',
    mensaje:
      `La cuenta ${contexto.etiqueta} no cuadra con ${modulos.join(', ')}: el mayor dice ${quetzales(mayorCentavos)} ` +
      `y los auxiliares ${quetzales(auxiliaresCentavos)} (diferencia de ${quetzales(diferenciaCentavos)}).` +
      explicacion(contexto.explicaciones) +
      (corregido?.texto ?? ''),
  };
}

function hallazgoSinEnlace({ modulo, rol, montoCentavos }: SaldoSinEnlace): HallazgoDeCierre {
  return {
    codigo: 'cuadratura_sin_enlace',
    nivel: 'aviso',
    mensaje: `${modulo} informa ${quetzales(montoCentavos)} del rol «${rol}», que no tiene cuenta enlazada: no se pudo cuadrar.`,
  };
}

/** Las cuadraturas de cada cuenta de control contra lo que informan los módulos (`pide_motivo` por diferencia). */
export function hallazgosDeCuadratura(
  resultado: ResultadoDeCuadratura,
  contexto: { etiquetas: ReadonlyMap<string, string>; explicaciones: ExplicacionesDeLaDiferencia },
): HallazgoDeCierre[] {
  return [
    ...resultado.diferencias.map((diferencia) =>
      hallazgoDeDiferencia(diferencia, {
        etiqueta: contexto.etiquetas.get(diferencia.cuentaId) ?? diferencia.cuentaId,
        explicaciones: contexto.explicaciones,
      }),
    ),
    ...resultado.sinEnlace.map(hallazgoSinEnlace),
  ];
}
