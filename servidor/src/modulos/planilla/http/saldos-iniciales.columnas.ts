import type { Columna, OpcionDeReferencia } from '../../core/intercambio/aplicacion/columnas.js';

const decimal = (clave: string, titulo: string): Columna => ({ clave, titulo, requerido: false, tipo: 'decimal' });

const siNo = (clave: string, titulo: string): Columna => ({ clave, titulo, requerido: false, tipo: 'siNo' });

/** Con el pendiente del período anterior en Q0, estas columnas dicen Sí: se pagó en su totalidad (§26.7). */
const COLUMNAS_DE_CONFIRMACION: Columna[] = [
  siNo('aguinaldoPendienteEnCeroConfirmado', 'Confirmo aguinaldo pendiente en Q0 (pagado en su totalidad)'),
  siNo('bono14PendienteEnCeroConfirmado', 'Confirmo Bono 14 pendiente en Q0 (pagado en su totalidad)'),
];

/** Los montos y los días del saldo; lo que se deja vacío vale cero, salvo los días suspendidos: vacío es sin declarar. */
const COLUMNAS_DE_MONTOS: Columna[] = [
  decimal('ordinarioDesdeDic', 'Ordinario desde el 1 de diciembre'),
  decimal('ordinarioDesdeJul', 'Ordinario desde el 1 de julio'),
  decimal('promedioUltimos6Meses', 'Promedio de los últimos 6 meses'),
  decimal('diasDeVacacionesPendientes', 'Días de vacaciones pendientes'),
  decimal(
    'diasGozadosACuenta',
    'Días de vacaciones ya gozados por adelantado (hasta el corte, del año sin cumplir; no los reste de los pendientes; ejemplo: 5)',
  ),
  decimal('diasSuspendidosDesdeDic', 'Días suspendidos desde el 1 de diciembre (de calendario; vacío: sin revisar)'),
  decimal('diasSuspendidosDesdeJul', 'Días suspendidos desde el 1 de julio (de calendario; vacío: sin revisar)'),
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
  ...COLUMNAS_DE_MONTOS,
  ...COLUMNAS_DE_CONFIRMACION,
];
