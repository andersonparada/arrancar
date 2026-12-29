import type { BalanceGeneralDto, EstadoDeResultadosDto, RenglonDeEstadoDto } from '../dto/estados.dto.js';
import { fechaCorta } from '../casos-uso/impresion/formato-de-impresion.js';
import { columnaDe, type CuerpoDeHoja, type FilaDeHoja } from './hoja-de-reporte.js';

const columnasComparativas = (actual: string, anterior: string) => [
  columnaDe('Concepto'),
  columnaDe(actual, 'monto'),
  columnaDe(anterior, 'monto'),
];

/** Los renglones que armó el servidor, con su mismo orden y nombres que la pantalla y el impreso. */
const filasDe = (renglones: readonly RenglonDeEstadoDto[]): FilaDeHoja[] =>
  renglones.map(({ nombre, tipo, actual, anterior }) => ({
    celdas: [tipo === 'rubro' ? `   ${nombre}` : nombre, actual, anterior],
    destacada: tipo !== 'rubro',
  }));

/** Lo que dice la pantalla cuando el balance general no cuadra. */
export const AVISO_DE_BALANCE_SIN_CUADRAR =
  'El activo no es igual al pasivo más el patrimonio. Revise las partidas del período y los enlaces de las cuentas; si sigue igual, avise a su contador.';

export const cuerpoDelBalanceGeneral = (balance: BalanceGeneralDto): CuerpoDeHoja => ({
  columnas: columnasComparativas(`Al ${fechaCorta(balance.corte)}`, `Al ${fechaCorta(balance.corteAnterior)}`),
  filas: filasDe(balance.renglones),
});

export function cuerpoDelEstadoDeResultados(estado: EstadoDeResultadosDto): CuerpoDeHoja {
  const rango = (desde: string, hasta: string) => `${fechaCorta(desde)} a ${fechaCorta(hasta)}`;
  return {
    columnas: columnasComparativas(
      rango(estado.desde, estado.hasta),
      rango(estado.desdeAnterior, estado.hastaAnterior),
    ),
    filas: filasDe(estado.renglones),
  };
}
