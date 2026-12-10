import { deCentavos } from '../../core/compartido/dominio/centavos.js';
import type { Columna } from '../../core/intercambio/aplicacion/columnas.js';
import type { ReporteDelDiferencialDto } from '../aplicacion/casos-uso/reporte-del-diferencial.js';
import { LEYENDA_DE_LA_SUGERENCIA } from '../dominio/sugerencia-fiscal.js';

/** Una fila del Excel: una partida con su diferencial del mes (el registro mensual de saldos en moneda extranjera). */
export interface FilaExportadaDeDiferencial {
  modulo: string;
  descripcion: string;
  moneda: string;
  naturaleza: string;
  saldoAlInicio: string;
  saldoAlFinal: string;
  base: string;
  tipoDeCierre: string;
  realizado: string;
  noRealizado: string;
  reversion: string;
  resultado: string;
  tratoDelRealizado: string;
  tratoDelNoRealizado: string;
}

const NATURALEZAS = {
  cuenta_bancaria: 'Cuenta bancaria',
  cuenta_por_pagar: 'Cuenta por pagar',
  saldo_a_favor: 'Saldo a favor',
  conversion: 'Conversión',
  reversion_por_anulacion: 'Reversión por anulación',
} as const;

/** Las notas de la hoja de instrucciones: fuente y leyenda fiscal. */
export const NOTAS_DEL_DIFERENCIAL = [
  'Fuente: Banco de Guatemala.',
  'Los saldos van en la moneda de la partida; la base, el realizado y el no realizado, en quetzales (positivo es ganancia).',
  LEYENDA_DE_LA_SUGERENCIA,
];

/** Las filas del reporte; la base y los resultados salen en quetzales con dos decimales. */
export const aFilasExportadasDeDiferencial = (reporte: ReporteDelDiferencialDto): FilaExportadaDeDiferencial[] =>
  reporte.filas.map((fila) => ({
    modulo: fila.modulo,
    descripcion: fila.descripcion,
    moneda: fila.moneda,
    naturaleza: NATURALEZAS[fila.naturaleza],
    saldoAlInicio: deCentavos(fila.saldoAlInicioCentavos),
    saldoAlFinal: deCentavos(fila.saldoAlFinalCentavos),
    base: deCentavos(fila.baseEnQuetzalesCentavos),
    tipoDeCierre: fila.tipoDeCierre ?? '',
    realizado: deCentavos(fila.realizadoCentavos),
    noRealizado: deCentavos(fila.noRealizadoCentavos),
    reversion: deCentavos(fila.reversionCentavos),
    resultado: deCentavos(fila.resultadoCentavos),
    tratoDelRealizado: fila.sugerenciaDelRealizado?.texto ?? '',
    tratoDelNoRealizado: fila.sugerenciaDelNoRealizado?.texto ?? '',
  }));

/** Las columnas del Excel del diferencial: solo se exporta, nunca se importa. */
export const columnasDelDiferencial: Columna[] = [
  { clave: 'modulo', titulo: 'Módulo', requerido: true, tipo: 'texto' },
  { clave: 'descripcion', titulo: 'Partida', requerido: true, tipo: 'texto' },
  { clave: 'moneda', titulo: 'Moneda', requerido: true, tipo: 'texto' },
  { clave: 'naturaleza', titulo: 'Naturaleza', requerido: true, tipo: 'texto' },
  { clave: 'saldoAlInicio', titulo: 'Saldo al inicio (moneda)', requerido: true, tipo: 'decimal' },
  { clave: 'saldoAlFinal', titulo: 'Saldo al cierre (moneda)', requerido: true, tipo: 'decimal' },
  { clave: 'base', titulo: 'Base (Q)', requerido: true, tipo: 'decimal' },
  { clave: 'tipoDeCierre', titulo: 'Tipo de cierre', requerido: false, tipo: 'decimal' },
  { clave: 'realizado', titulo: 'Realizado (Q)', requerido: true, tipo: 'decimal' },
  { clave: 'noRealizado', titulo: 'No realizado (Q)', requerido: true, tipo: 'decimal' },
  { clave: 'reversion', titulo: 'Reversión del cierre anterior (Q)', requerido: true, tipo: 'decimal' },
  { clave: 'resultado', titulo: 'Ganancia o pérdida (Q)', requerido: true, tipo: 'decimal' },
  { clave: 'tratoDelRealizado', titulo: 'Trato en el ISR del realizado (sugerido)', requerido: false, tipo: 'texto' },
  {
    clave: 'tratoDelNoRealizado',
    titulo: 'Trato en el ISR del no realizado (sugerido)',
    requerido: false,
    tipo: 'texto',
  },
];
