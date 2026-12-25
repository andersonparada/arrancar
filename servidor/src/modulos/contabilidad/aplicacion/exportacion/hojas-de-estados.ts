import type {
  BalanceGeneralDto,
  EstadoDeResultadosDto,
  ParDeImportesDto,
  SeccionComparativaDto,
} from '../dto/estados.dto.js';
import { fechaCorta } from '../casos-uso/impresion/formato-de-impresion.js';
import { columnaDe, type CuerpoDeHoja, type FilaDeHoja } from './hoja-de-reporte.js';

const columnasComparativas = (actual: string, anterior: string) => [
  columnaDe('Concepto'),
  columnaDe(actual, 'monto'),
  columnaDe(anterior, 'monto'),
];

const filaDe = (nombre: string, par: ParDeImportesDto, destacada = true): FilaDeHoja => ({
  celdas: [nombre, par.actual, par.anterior],
  destacada,
});

const filasDeSeccion = (seccion: SeccionComparativaDto): FilaDeHoja[] => [
  { celdas: [seccion.nombre, null, null], destacada: true },
  ...seccion.filas.map((fila) => filaDe(`   ${fila.nombre}`, fila, false)),
  filaDe(`Total ${seccion.nombre.toLowerCase()}`, seccion),
];

export const cuerpoDelBalanceGeneral = (balance: BalanceGeneralDto): CuerpoDeHoja => ({
  columnas: columnasComparativas(`Al ${fechaCorta(balance.corte)}`, `Al ${fechaCorta(balance.corteAnterior)}`),
  filas: [
    ...balance.secciones.flatMap(filasDeSeccion),
    filaDe('Total activo', balance.totalActivo),
    filaDe('Total pasivo', balance.totalPasivo),
    filaDe('Total patrimonio', balance.totalPatrimonio),
  ],
});

export function cuerpoDelEstadoDeResultados(estado: EstadoDeResultadosDto): CuerpoDeHoja {
  const rango = (desde: string, hasta: string) => `${fechaCorta(desde)} a ${fechaCorta(hasta)}`;
  return {
    columnas: columnasComparativas(
      rango(estado.desde, estado.hasta),
      rango(estado.desdeAnterior, estado.hastaAnterior),
    ),
    filas: [
      ...estado.secciones.flatMap(filasDeSeccion),
      ...estado.utilidades.map((utilidad) => filaDe(utilidad.nombre, utilidad)),
    ],
  };
}
