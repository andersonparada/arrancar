import type { Columna, OpcionDeReferencia } from '../../core/intercambio/aplicacion/columnas.js';

const decimal = (clave: string, titulo: string): Columna => ({ clave, titulo, requerido: false, tipo: 'decimal' });

/** Las columnas del Excel de saldos iniciales: la persona por su nombre o código y los montos (vacío vale cero). */
export const columnasDeSaldosIniciales = (trabajadores: () => Promise<OpcionDeReferencia[]>): Columna[] => [
  {
    clave: 'trabajadorId',
    titulo: 'Trabajador',
    requerido: true,
    tipo: 'referencia',
    campoDeNombre: 'trabajadorNombre',
    tambienPorCodigo: true,
    opciones: trabajadores,
  },
  decimal('ordinarioDesdeDic', 'Ordinario desde el 1 de diciembre'),
  decimal('ordinarioDesdeJul', 'Ordinario desde el 1 de julio'),
  decimal('promedioUltimos6Meses', 'Promedio de los últimos 6 meses'),
  decimal('diasDeVacacionesPendientes', 'Días de vacaciones pendientes'),
  decimal('provisionAguinaldo', 'Provisión de aguinaldo'),
  decimal('provisionBono14', 'Provisión de Bono 14'),
  decimal('provisionVacaciones', 'Provisión de vacaciones'),
  decimal('provisionIndemnizacion', 'Provisión de indemnización'),
  decimal('isrRetenidoEnElAnio', 'ISR retenido en el año'),
  decimal('aguinaldoPagadoDelPeriodo', 'Aguinaldo ya pagado del período'),
  decimal('bono14PagadoDelPeriodo', 'Bono 14 ya pagado del período'),
  decimal('promedioDiarioDeVacaciones', 'Promedio diario de vacaciones'),
  decimal('aguinaldoPendientePeriodoAnterior', 'Aguinaldo pendiente del período anterior'),
  decimal('bono14PendientePeriodoAnterior', 'Bono 14 pendiente del período anterior'),
];
