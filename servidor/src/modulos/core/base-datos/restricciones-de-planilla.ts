import { RESTRICCIONES_DE_CUADRILLAS } from './restricciones-de-cuadrillas.js';
import { RESTRICCIONES_DE_DIAS_DE_CUADRILLA } from './restricciones-de-dias-de-cuadrilla.js';
import { RESTRICCIONES_DE_EMBARGOS } from './restricciones-de-embargos.js';
import { RESTRICCIONES_DE_LABORES } from './restricciones-de-labores.js';
import type { RestriccionDePrivilegios } from './privilegios-restringidos.js';

/** Las cifras de la ley solo se agregan: la aplicación no las cambia ni las borra (corregir es agregar otra versión). */
const SOLO_AGREGAR: RestriccionDePrivilegios = { sin: ['update', 'delete'] };

const COLUMNAS_ACTUALIZABLES_DE_TRABAJADORES = [
  'codigo',
  'sexo',
  'fecha_de_nacimiento',
  'vecindad_departamento_codigo',
  'vecindad_municipio_codigo',
  'nacionalidad',
  'estado_civil',
  'hijos',
  'es_madre',
  'afiliado_igss',
  'numero_de_afiliacion',
  'motivo_sin_igss',
  'localidad_id',
  'grupo_de_pago_id',
  'forma_de_pago',
  'banco',
  'tipo_de_cuenta',
  'numero_de_cuenta',
  'cuenta_cambiada_en',
  'cuenta_cambiada_por',
  'datos_incompletos',
  'incompleto_desde',
  'activo',
  'actualizado_en',
  'actualizado_por',
] as const;

/**
 * Planilla (`docs/modulos/diseno-planilla.md` §5.24). Cada paso suma aquí las tablas que crea; un módulo con alguna
 * tabla en el mapa las debe tener todas (lo revisa una prueba).
 */
export const RESTRICCIONES_DE_PLANILLA: Readonly<Record<string, RestriccionDePrivilegios | null>> = {
  ...RESTRICCIONES_DE_CUADRILLAS,
  ...RESTRICCIONES_DE_DIAS_DE_CUADRILLA,
  ...RESTRICCIONES_DE_LABORES,
  ...RESTRICCIONES_DE_EMBARGOS,
  'planilla.parametros_legales': SOLO_AGREGAR,
  'planilla.salarios_minimos': SOLO_AGREGAR,
  'planilla.circunscripciones': SOLO_AGREGAR,
  'planilla.escala_de_suspension_sin_igss': SOLO_AGREGAR,
  'planilla.asuetos_laborales': SOLO_AGREGAR,
  'planilla.fiestas_locales': null,
  'planilla.asuetos_de_empresa': null,
  'planilla.datos_patronales': null,
  'planilla.conceptos': null,
  'planilla.conceptos_base': null,
  'planilla.puestos': null,
  'planilla.conceptos_de_puesto': null,
  'planilla.grupos_de_pago': null,
  'planilla.accesos_a_grupos_de_pago': null,
  /** La declaración de mayoría de edad, la cuenta de la transacción y el tercero no se reescriben (§5.24, §22). */
  'planilla.trabajadores': { sin: [], actualizarSolo: COLUMNAS_ACTUALIZABLES_DE_TRABAJADORES },
  'planilla.relaciones_laborales': null,
  'planilla.condiciones': null,
  'planilla.conceptos_de_condicion': null,
  'planilla.planillas': null,
  'planilla.novedades': null,
  /** Un descuento no se borra: se termina o se anula (con su motivo); el disparador protege los ya aplicados. */
  'planilla.descuentos_programados': { sin: ['delete'] },
  /** Un abono o reintegro no se borra ni se reescribe: solo se anula (§37.4). */
  'planilla.abonos_y_reintegros': {
    sin: ['delete'],
    actualizarSolo: [
      'estado',
      'forma',
      'movimiento_id',
      'pagado_por',
      'fecha_de_pago',
      'fecha_de_anulacion',
      'motivo_de_anulacion',
      'actualizado_en',
      'actualizado_por',
    ],
  },
  /** Lo condonado no se borra ni se reescribe: solo se anula; quién y cuándo los pone un disparador (§37.20). */
  'planilla.condonaciones': {
    sin: ['delete'],
    actualizarSolo: ['estado', 'fecha_de_anulacion', 'motivo_de_anulacion', 'actualizado_en', 'actualizado_por'],
  },
  /** De una entrega solo cambian su vigencia y la marca de entrega (§37.20). */
  'planilla.entregas_de_anticipos': {
    sin: ['delete'],
    actualizarSolo: [
      'vigente',
      'entregado_en',
      'entregado_por',
      'constancia',
      'deshecha_en',
      'deshecha_por',
      'motivo_de_deshacer',
      'actualizado_en',
      'actualizado_por',
    ],
  },
  'planilla.recibos': null,
  'planilla.saldos_iniciales': null,
  /**
   * Dato de salud (PL-EL): no se borra (se anula con motivo y se conserva) y solo se reescriben las fechas, el cierre, la
   * autorización y la anulación; la persona, la relación y la ubicación (que mueve una función) no cambian.
   */
  'planilla.protecciones_de_maternidad': {
    sin: ['delete'],
    actualizarSolo: [
      'fecha_de_aviso',
      'fecha_de_certificacion',
      'fecha_probable_de_parto',
      'fecha_real_de_parto',
      'fecha_fin_de_lactancia',
      'fecha_fin_de_proteccion',
      'juzgado',
      'expediente',
      'fecha_de_autorizacion',
      'anulada_en',
      'actualizado_en',
      'actualizado_por',
    ],
  },
  /** Lo hecho con las provisiones solo se agrega: anular una planilla agrega la reversa (PL-CT). */
  'planilla.movimientos_de_provision': SOLO_AGREGAR,
  /** Los cambios de `registrar_provisiones` y desde cuándo rige cada uno solo se agregan (PL-CT). */
  'planilla.vigencias_de_provisiones': SOLO_AGREGAR,
  /** Quien intervino queda anotado: solo se agrega y se quita en borrador o calculada (el disparador lo exige). */
  'planilla.intervinientes_de_planilla': { sin: ['update'] },
  /** Se reescriben al recalcular (`delete` + `insert` en borrador); el disparador protege las de una planilla aprobada. */
  'planilla.lineas_de_recibo': { sin: ['update'] },
  'planilla.costos_de_recibo': { sin: ['update'] },
  'planilla.repartos_de_linea': { sin: ['update'] },
  /** Se reescribe al recalcular (`delete` + `insert` en borrador); el disparador protege los de una planilla aprobada. */
  'planilla.computos_de_finiquito': { sin: ['update'] },
  /** La primera emisión y la versión del texto no cambian: solo sube el contador de impresiones. */
  'planilla.emisiones_de_constancia': {
    sin: ['delete'],
    actualizarSolo: ['impresiones', 'actualizado_en', 'actualizado_por'],
  },
  /** Un pago no se borra: se anula (solo cambian su estado y la fecha y el motivo de la anulación; §5.24, S10). */
  'planilla.pagos': {
    sin: ['delete'],
    // `monto` baja al quitar de un pago sin banco a quien no recibió; `verificar_totales_del_pago` lo cuadra.
    actualizarSolo: [
      'estado',
      'monto',
      'fecha_de_anulacion',
      'motivo_de_anulacion',
      // «Corregir el pago»: quién pagó y el día real de entrega, sin tocar la fecha de los libros.
      'pagador',
      'fecha_de_entrega',
      'corregido_en',
      'corregido_por',
      'motivo_de_correccion',
      'actualizado_en',
      'actualizado_por',
    ],
  },
  /** De un recibo pagado solo cambian su vigencia y la entrega que marca el custodio (§5.24). */
  'planilla.pagos_de_recibos': {
    sin: ['delete'],
    actualizarSolo: ['vigente', 'entregado_en', 'entregado_por', 'constancia', 'actualizado_en', 'actualizado_por'],
  },
  /** Un retiro no se borra: se liquida o se anula. */
  'planilla.retiros_de_efectivo': {
    sin: ['delete'],
    actualizarSolo: [
      'estado',
      'sobrante',
      'faltante',
      'motivo_de_faltante',
      'destino_del_faltante',
      'custodio_tercero_id',
      'movimiento_de_deposito_id',
      'fecha_de_anulacion',
      'motivo_de_anulacion',
      'actualizado_en',
      'actualizado_por',
    ],
  },
  /** Una declaración del IGSS no se borra ni se reescriben sus cifras: avanza de estado o se anula (§5.24). */
  'planilla.declaraciones_de_igss': {
    sin: ['delete'],
    actualizarSolo: [
      'estado',
      'numero_de_planilla_igss',
      'fecha_de_presentacion',
      'pago_movimiento_id',
      'fecha_de_pago',
      'observaciones',
      'fecha_de_anulacion',
      'motivo_de_anulacion',
      'actualizado_en',
      'actualizado_por',
      // Al presentar se anota la boleta del portal y su ajuste; al pagar, los recargos. Las cuotas y el total no cambian.
      'ajuste',
      'ajuste_de_produccion',
      'total_de_la_boleta',
      'recargos',
      'recargos_pagados',
      'motivo_del_ajuste',
    ],
  },
  /** El estimado por persona queda congelado al preparar. */
  'planilla.ajustes_minimos': { sin: ['update', 'delete'] },
  /** El pago del ISR retenido no se borra: solo se anula. */
  'planilla.pagos_de_isr_retenido': {
    sin: ['delete'],
    actualizarSolo: ['estado', 'fecha_de_anulacion', 'motivo_de_anulacion', 'actualizado_en', 'actualizado_por'],
  },
  /** Lo respondido a una clave no se reescribe ni se borra. */
  'planilla.operaciones_idempotentes': SOLO_AGREGAR,
};
