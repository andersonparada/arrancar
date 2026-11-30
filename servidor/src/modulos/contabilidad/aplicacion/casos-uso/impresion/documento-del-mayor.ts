import type { BloqueImpreso, DocumentoImpreso } from '../../../dominio/impresion/documento-impreso.js';
import type { MayorDeCuentaDto } from '../../dto/reporte.dto.js';
import { columna, descripcionDelRango, fechaCorta, fila, monto, montoOVacio } from './formato-de-impresion.js';

export interface DatosDelMayor {
  ejercicio: number;
  desdeMes: number;
  hastaMes: number;
  cuentas: readonly MayorDeCuentaDto[];
}

const COLUMNAS = [
  columna('Fecha', 8),
  columna('N.º Diario', 7),
  columna('Partida', 7),
  columna('Concepto', 40),
  columna('Debe', 12.5, 'right'),
  columna('Haber', 12.5, 'right'),
  columna('Saldo', 13, 'right'),
];

/** Una cuenta: su saldo anterior, sus movimientos con el saldo corrido y su saldo final. */
function bloqueDeLaCuenta(cuenta: MayorDeCuentaDto): BloqueImpreso {
  const anterior = fila(['', '', '', 'Saldo anterior', '', '', monto(cuenta.saldoAnterior)], 'subtotal');
  const movimientos = cuenta.movimientos.map((m) =>
    fila([
      fechaCorta(m.fecha),
      String(m.numeroDeDiario ?? ''),
      String(m.numero),
      m.descripcion ? `${m.glosa} — ${m.descripcion}` : m.glosa,
      montoOVacio(m.debe),
      montoOVacio(m.haber),
      monto(m.saldo),
    ]),
  );
  const final = fila(
    ['', '', '', 'Totales y saldo final', monto(cuenta.debe), monto(cuenta.haber), monto(cuenta.saldoFinal)],
    'total',
  );
  return { titulo: `${cuenta.codigo} ${cuenta.nombre}`, columnas: COLUMNAS, filas: [anterior, ...movimientos, final] };
}

/** El Libro Mayor: una tabla por cuenta de detalle con saldo o movimiento. Un saldo positivo es deudor. */
export function documentoDelMayor(datos: DatosDelMayor): DocumentoImpreso {
  return {
    subtitulos: [descripcionDelRango(datos), 'Saldos con signo: positivo es deudor y negativo, acreedor'],
    bloques: datos.cuentas.map(bloqueDeLaCuenta),
  };
}
