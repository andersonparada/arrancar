import type { RestriccionDePrivilegios } from './privilegios-restringidos.js';

/** Todo menos quién es la cuadrilla (su empresa, su cuenta, su clase) y quién la creó. */
const COLUMNAS_ACTUALIZABLES_DE_CUADRILLAS = [
  'nombre',
  'localidad_id',
  'grupo_de_pago_id',
  'puesto_id',
  'encargado_trabajador_id',
  'concepto_de_unidades_id',
  'unidad',
  'descripcion_del_hecho',
  'contratista_tercero_id',
  'numero_patronal_del_contratista',
  'contrato_escrito',
  'medios_propios',
  'empresa_dirige_el_trabajo',
  'documento_de_cobro',
  'tarifa_diaria',
  'tarifa_por_unidad',
  'vigente_desde',
  'vigente_hasta',
  'estado',
  'observaciones',
  'actualizado_en',
  'actualizado_por',
] as const;

/** Cuadrillas (PL-CU, §39.8): una jornada no se edita ni se borra, y un reparto solo se retira. */
export const RESTRICCIONES_DE_CUADRILLAS: Readonly<Record<string, RestriccionDePrivilegios | null>> = {
  'planilla.cuadrillas': { sin: [], actualizarSolo: COLUMNAS_ACTUALIZABLES_DE_CUADRILLAS },
  'planilla.jornadas_de_cuadrilla': {
    sin: ['delete'],
    actualizarSolo: [
      'estado',
      'anulada_en',
      'anulada_por',
      'motivo_de_anulacion',
      'repartida_en',
      'repartida_por',
      'tarifa_diaria',
      'tarifa_por_unidad',
      'observaciones',
      'actualizado_en',
      'actualizado_por',
    ],
  },
  'planilla.asistentes_de_jornada': {
    sin: ['delete'],
    actualizarSolo: ['vigente', 'actualizado_en', 'actualizado_por'],
  },
};
