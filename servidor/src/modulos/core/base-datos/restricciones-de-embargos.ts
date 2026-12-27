import type { RestriccionDePrivilegios } from './privilegios-restringidos.js';

const soloEstas = (columnas: readonly string[]): RestriccionDePrivilegios => ({
  sin: ['delete'],
  actualizarSolo: [...columnas, 'actualizado_en', 'actualizado_por'],
});

/** Las tablas de los embargos (`docs/modulos/diseno-planilla.md` §43.4). Nada se borra. */
export const RESTRICCIONES_DE_EMBARGOS: Readonly<Record<string, RestriccionDePrivilegios>> = {
  /** No cambian la orden, la referencia, quién fijó el receptor ni quién la registró. */
  'planilla.ordenes_de_embargo': soloEstas([
    'oficio_numero',
    'oficio_sin_numero',
    'oficio_fecha',
    'recibida_por',
    'recibida_a_las',
    'origen_de_la_hora',
    'entrega_ordenada',
    'receptor_ordenado',
    'cuenta_de_entrega',
    'que_trae_el_oficio',
    'inicio_segun_el_oficio',
    'rige_desde',
    'trae_atrasos',
    'monto_de_atrasos',
    'alcanza_lo_retenido',
    'por_completar',
  ]),
  'planilla.resoluciones_de_embargos': soloEstas(['anulada_en', 'motivo_de_anulacion']),
  'planilla.ordenes_de_la_resolucion': { sin: ['update', 'delete'] },
  'planilla.autorizaciones_de_embargos': soloEstas(['estado', 'motivo_de_resolucion', 'documento_revisado']),
  'planilla.lineas_de_devolucion': { sin: ['update', 'delete'] },
  'planilla.informes_al_juzgado': soloEstas(['acuse', 'estado', 'fecha_de_anulacion', 'motivo_de_anulacion']),
  /** Quién anuló y cuándo lo pone la base. */
  'planilla.pagos_de_retenciones': soloEstas([
    'comprobante_numero',
    'comprobante_fecha',
    'estado',
    'fecha_de_anulacion',
    'motivo_de_anulacion',
  ]),
  'planilla.renglones_de_pago_de_retencion': { sin: ['update', 'delete'] },
};
