import type { TipoDePartida } from '../../dominio/tipos-de-partida.js';
import type {
  BalanceDeComprobacionDto,
  DiarioDto,
  FilaDelBalanceDto,
  MayorDeCuentaDto,
  MayorDto,
  MovimientoDeLibroDto,
  PartidaDelDiarioDto,
} from '../dto/reporte.dto.js';
import { columnaDe, type CuerpoDeHoja, type FilaDeHoja } from './hoja-de-reporte.js';

export const NOMBRE_DEL_TIPO: Record<TipoDePartida, string> = {
  diario: 'Diario',
  ajuste: 'Ajuste',
  reclasificacion: 'Reclasificación',
  apertura: 'Apertura',
  cierre: 'Cierre',
  correccion: 'Corrección',
  automatica: 'Automática',
  traslado: 'Traslado del resultado',
};

const COLUMNAS_DEL_DIARIO = [
  columnaDe('Fecha', 'fecha'),
  columnaDe('N.º de Diario', 'entero'),
  columnaDe('Partida', 'entero'),
  columnaDe('Tipo'),
  columnaDe('Estado'),
  columnaDe('Código'),
  columnaDe('Cuenta'),
  columnaDe('Glosa'),
  columnaDe('Detalle'),
  columnaDe('Tercero'),
  columnaDe('Debe', 'monto'),
  columnaDe('Haber', 'monto'),
];

function filasDeLaPartida(partida: PartidaDelDiarioDto): FilaDeHoja[] {
  const encabezado = [partida.fecha, partida.numeroDeDiario, partida.numero, NOMBRE_DEL_TIPO[partida.tipo]];
  const estado = partida.anulada ? 'ANULADA (no suma)' : 'Contabilizada';
  return partida.lineas.map((linea) => ({
    celdas: [
      ...encabezado,
      estado,
      linea.cuentaCodigo,
      linea.cuentaNombre,
      partida.glosa,
      linea.descripcion,
      linea.tercero ?? null,
      linea.debe,
      linea.haber,
    ],
  }));
}

/** El Diario, una fila por línea; el total es el de la pantalla (las anuladas salen marcadas y no suman). */
export function cuerpoDelDiario(diario: DiarioDto): CuerpoDeHoja {
  const total: FilaDeHoja = {
    celdas: [...Array<null>(9).fill(null), 'Totales sin las anuladas', diario.debe, diario.haber],
    destacada: true,
  };
  return { columnas: COLUMNAS_DEL_DIARIO, filas: [...diario.partidas.flatMap(filasDeLaPartida), total] };
}

const COLUMNAS_DEL_MAYOR = [
  columnaDe('Código'),
  columnaDe('Cuenta'),
  columnaDe('Fecha', 'fecha'),
  columnaDe('N.º de Diario', 'entero'),
  columnaDe('Partida', 'entero'),
  columnaDe('Tipo'),
  columnaDe('Glosa'),
  columnaDe('Detalle'),
  columnaDe('Tercero'),
  columnaDe('Debe', 'monto'),
  columnaDe('Haber', 'monto'),
  columnaDe('Saldo', 'monto'),
];

const filaDelMovimiento = (cuenta: MayorDeCuentaDto, m: MovimientoDeLibroDto): FilaDeHoja => ({
  celdas: [
    cuenta.codigo,
    cuenta.nombre,
    m.fecha,
    m.numeroDeDiario,
    m.numero,
    NOMBRE_DEL_TIPO[m.tipo],
    m.glosa,
    m.descripcion,
    m.tercero ?? null,
    m.debe,
    m.haber,
    m.saldo,
  ],
});

/** Una fila de saldos de la cuenta, con su rótulo en la glosa. */
function filaDeLaCuenta(cuenta: MayorDeCuentaDto, rotulo: string, montos: Array<string | null>): FilaDeHoja {
  const vacias = [null, null, null, null];
  return { celdas: [cuenta.codigo, cuenta.nombre, ...vacias, rotulo, null, null, ...montos], destacada: true };
}

const filasDeLaCuenta = (cuenta: MayorDeCuentaDto): FilaDeHoja[] => [
  filaDeLaCuenta(cuenta, 'Saldo inicial', [null, null, cuenta.saldoAnterior]),
  ...cuenta.movimientos.map((movimiento) => filaDelMovimiento(cuenta, movimiento)),
  filaDeLaCuenta(cuenta, 'Totales y saldo final', [cuenta.debe, cuenta.haber, cuenta.saldoFinal]),
];

/** El Mayor, una fila por línea, con el saldo inicial y el saldo corrido (positivo es deudor). */
export const cuerpoDelMayor = (mayor: MayorDto): CuerpoDeHoja => ({
  columnas: COLUMNAS_DEL_MAYOR,
  filas: mayor.cuentas.flatMap(filasDeLaCuenta),
});

const COLUMNAS_DEL_BALANCE = [
  columnaDe('Código'),
  columnaDe('Cuenta'),
  columnaDe('Nivel', 'entero'),
  columnaDe('Saldo inicial deudor', 'monto'),
  columnaDe('Saldo inicial acreedor', 'monto'),
  columnaDe('Debe', 'monto'),
  columnaDe('Haber', 'monto'),
  columnaDe('Saldo final deudor', 'monto'),
  columnaDe('Saldo final acreedor', 'monto'),
];

const filaDelBalance = (fila: FilaDelBalanceDto): FilaDeHoja => ({
  celdas: [
    fila.codigo,
    fila.nombre,
    fila.nivel,
    fila.saldoInicial.deudor,
    fila.saldoInicial.acreedor,
    fila.debe,
    fila.haber,
    fila.saldoFinal.deudor,
    fila.saldoFinal.acreedor,
  ],
  destacada: !fila.esDeDetalle,
});

/** El balance de saldos, con los totales de las cuentas de detalle. */
export function cuerpoDelBalance({ filas, totales }: BalanceDeComprobacionDto): CuerpoDeHoja {
  const { saldoInicial, debe, haber, saldoFinal } = totales;
  const celdas = [null, 'Totales (cuentas de detalle)', null, saldoInicial.deudor, saldoInicial.acreedor];
  const total = { celdas: [...celdas, debe, haber, saldoFinal.deudor, saldoFinal.acreedor], destacada: true };
  return { columnas: COLUMNAS_DEL_BALANCE, filas: [...filas.map(filaDelBalance), total] };
}

/** Lo que dice la pantalla cuando el balance de saldos no cuadra. */
export const AVISO_DE_BALANCE_DE_SALDOS_SIN_CUADRAR =
  'El balance no cuadra. Revise las partidas del período y consulte las cuadraturas.';
