import type { EtiquetasDeConfiguracion } from '../core/modulos-sistema/etiquetas-de-configuracion.js';

/** Cómo se lee en pantalla cada opción de las variables de opciones fijas. */
export const ETIQUETAS_DE_FINIQUITO_EMBARGOS_Y_CONTABILIDAD: EtiquetasDeConfiguracion = {
  'planilla.finiquito.prestaciones': { aguinaldo: 'Aguinaldo', bono_14: 'Bono 14', vacaciones: 'Vacaciones' },
  'planilla.finiquito.base_de_aguinaldo_y_bono14': {
    max_vigente_o_promedio: 'El mayor entre el salario vigente y el promedio',
    promedio_para_todos: 'El promedio para todos',
  },
  'planilla.finiquito.periodo_anterior': {
    ventana_o_historial: 'En la ventana de pago o con historial',
    siempre: 'Siempre',
    solo_ventana: 'Solo en la ventana de pago',
  },
  'planilla.finiquito.divisor_anual': { '365': '365 días', '360': '360 días' },
  'planilla.finiquito.saldo_de_anticipos': { descontar: 'Descontar del finiquito', conservar: 'Conservar vigente' },
  'planilla.finiquito.anticipo_contra_aguinaldo_y_bono14': {
    con_autorizacion: 'Solo con autorización escrita',
    nunca: 'Nunca',
  },
  'planilla.embargos.al_terminar_la_relacion': { conservar: 'Conservar vigente', terminar: 'Terminar el embargo' },
  'planilla.embargos.base': { literal: 'Base embargable (literal)', total_con_piso: 'Sin bajar del salario mínimo' },
  'planilla.embargos.combinacion': {
    adicional: 'Adicional: alimentos primero',
    excluyentes: 'Excluyentes: solo alimentos',
  },
  'planilla.embargos.rotulo_en_boleta': { generico: '«Embargo judicial»', concepto: 'Nombre del concepto' },
  'planilla.embargos.freno_por_alimentos_posteriores': {
    segun_la_orden: 'Según lo que diga la orden',
    siempre: 'Siempre',
  },
  'planilla.embargos.separacion_al_pagar': { bloquear: 'Bloquear', avisar: 'Permitir con motivo' },
  'planilla.embargos.bases_permitidas': {
    literal: 'Base embargable (literal)',
    total_con_piso: 'Sin bajar del salario mínimo',
  },
  'planilla.embargos.combinaciones_permitidas': {
    adicional: 'Adicional: alimentos primero',
    excluyentes: 'Excluyentes: solo alimentos',
  },
  'planilla.contabilidad.detalle_de_sueldos_por_pagar': {
    por_trabajador: 'Una línea por trabajador',
    agregado: 'Una sola línea',
  },
  'planilla.contabilidad.detalle_de_provisiones': {
    por_trabajador: 'Una línea por trabajador',
    por_rol: 'Una línea por tipo de provisión',
  },
  'planilla.contabilidad.ventaja_economica': {
    no_asentar: 'No asentarla',
    asentar_contra_rol: 'Asentarla como especie entregada al personal',
  },
  'planilla.contabilidad.especie_con_iva': { segun_regimen: 'Según el régimen', si: 'Sí', no: 'No' },
  'planilla.contabilidad.liberacion_en_produccion': {
    recuperacion: 'Recuperación de provisiones',
    por_asignar: 'Mano de obra por asignar',
  },
  'planilla.contabilidad.sobrante_de_provision': { ajuste_del_cierre: 'Dejarlo para el ajuste del cierre' },
};
