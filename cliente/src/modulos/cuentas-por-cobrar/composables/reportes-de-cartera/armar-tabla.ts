import type { ClaveDeReporteDeCartera } from './definiciones-de-cartera';
import type { TablaDeCartera } from './tabla-de-cartera';
import { tablaDeSaldosAFavor } from './tabla-a-favor';
import { tablaDeAnticipos } from './tabla-de-anticipos';
import { tablaDeAntiguedad, tablaDePorVencer, tablaDeSaldosPorCliente } from './tablas-al-corte';
import { tablaDeCastigos } from './tabla-de-castigos';
import { tablaDeCobrosRealizados } from './tabla-de-cobros';
import { tablaDeEstadoDeCuenta } from './tablas-del-periodo';

/** La respuesta de cada reporte llega con su forma; aquí cada clave sabe cómo convertirla. */
export const ARMADORES: Record<ClaveDeReporteDeCartera, (respuesta: never) => TablaDeCartera> = {
  antiguedad: tablaDeAntiguedad,
  'saldos-por-cliente': tablaDeSaldosPorCliente,
  'estado-de-cuenta': tablaDeEstadoDeCuenta,
  'documentos-por-vencer': tablaDePorVencer,
  'cobros-realizados': tablaDeCobrosRealizados,
  'saldos-a-favor': tablaDeSaldosAFavor,
  castigos: tablaDeCastigos,
  'anticipos-de-servicio-vencidos': tablaDeAnticipos,
};
