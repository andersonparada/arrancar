import type { RestriccionDePrivilegios } from './privilegios-restringidos.js';

/** Las filas del día no se borran: se anulan o dejan de estar vigentes, y solo cambia lo que la corrección necesita. */
const soloCambia = (...columnas: string[]): RestriccionDePrivilegios => ({
  sin: ['delete'],
  actualizarSolo: [...columnas, 'actualizado_en', 'actualizado_por'],
});

/** El día de la cuadrilla (`diseno-dia-de-la-cuadrilla.md` §7.7). */
export const RESTRICCIONES_DE_DIAS_DE_CUADRILLA: Readonly<Record<string, RestriccionDePrivilegios | null>> = {
  'planilla.dias_de_cuadrilla': soloCambia(
    'version',
    'nadie_trabajo',
    'sin_cambios_de_asistencia',
    'observaciones',
    'horas_del_dia_corto',
    'estado',
    'anulado_en',
    'anulado_por',
    'motivo_de_anulacion',
  ),
  'planilla.asistencias_del_dia': soloCambia('vigente', 'sin_trabajo_asignado'),
  'planilla.tarjetas_del_dia': soloCambia('vigente', 'orden', 'modo_de_cantidad', 'total_del_grupo', 'general_elegido'),
  'planilla.renglones_del_dia': soloCambia(
    'vigente',
    'precio',
    'precio_de_labor_id',
    'precio_pendiente',
    'importe_estimado',
    'complemento_estimado',
    'pago_aparte_estimado',
    'novedad_id',
  ),
  'planilla.revisiones_del_dia': soloCambia(
    'vigente',
    'estado',
    'atencion',
    'atendida_en',
    'atendida_por',
    'motivo',
    'novedad_id',
    'bajo_lo_de_ley',
  ),
  /** El horario corto se agrega y se anula; no se corrige. */
  'planilla.horarios_cortos': soloCambia('estado', 'anulado_en', 'anulado_por', 'motivo_de_anulacion'),
  /** Un borrador no es un registro: se guarda, se cambia y se borra. */
  'planilla.borradores_del_dia': null,
};
