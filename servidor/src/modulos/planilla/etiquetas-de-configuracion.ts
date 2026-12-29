import type { EtiquetasDeConfiguracion } from '../core/modulos-sistema/etiquetas-de-configuracion.js';

/** Cómo se lee en pantalla cada opción de las variables de opciones fijas. */
export const ETIQUETAS_DE_PLANILLA: EtiquetasDeConfiguracion = {
  'planilla.igss.base_minima_por_periodo': {
    por_dias: 'Los días que se declaran',
    mes_completo: 'El mes completo',
  },
  'planilla.minimo.complemento': {
    todos: 'A todos los días',
    destajo_y_horas: 'Solo a los días de tareas u horas',
    apagado: 'No pagarlo',
  },
  'planilla.aprobacion.asueto_por_venir': {
    avisar: 'Avisar y dejar seguir',
    pedir_motivo: 'Pedir un motivo',
    impedir: 'No dejar aprobar',
  },
  'planilla.asueto.reparto_de_la_tarde': { por_horas: 'Proponer por horas', sin_propuesta: 'Sin propuesta' },
  'planilla.dias.dia_corto_por_hora': {
    dia_completo: 'El día ordinario completo',
    minimo_garantizado: 'Las horas, con el mínimo garantizado',
  },
  'planilla.dias.quien_dice_el_dia_corto': { caporal: 'El caporal', oficina: 'Solo la oficina' },
  'planilla.dias.extra_del_dia_corto': {
    desde_la_salida: 'Desde la salida',
    desde_el_limite_semanal: 'Desde el límite semanal',
  },
  'planilla.jornada.limite_semanal': { '44': '44 horas', '45': '45 horas', '48': '48 horas' },
  'planilla.cuadrillas.jornadas_sin_repartir_al_aprobar': {
    bloquear: 'Bloquear',
    avisar: 'Avisar y dejar seguir',
  },
  'planilla.cuadrillas.personas_de_otro_grupo': { avisar: 'Avisar y dejar seguir', rechazar: 'No dejar repartir' },
  'planilla.cuadrillas.reparto_de_unidades': {
    partes_iguales: 'En partes iguales',
    segun_jornales: 'Según los jornales de cada persona',
  },
  'planilla.cuadrillas.mixto_con_tareas': { tarea: 'Solo sus tareas', dia_y_tarea: 'El día y sus tareas' },
  'planilla.cuadrillas.altas_con_jornadas_anteriores': { avisar: 'Avisar y dejar seguir', bloquear: 'Bloquear' },
  'planilla.calculo.dias_por_mes': { '30': '30 días (mes comercial)', reales: 'Días reales del mes' },
  'planilla.provisiones.indemnizacion': { ninguna: 'No provisionar', fiscal: 'Provisión fiscal' },
  'planilla.contingencia.cuotas_omitidas': { revelar: 'Solo revelarlas', provisionar: 'Provisionarlas cada mes' },
  'planilla.septimo.dias_de_la_semana': { '5': '5 días', '6': '6 días' },
  'planilla.septimo.falta_injustificada': {
    proporcional: 'Se rebaja en proporción',
    se_pierde: 'Se pierde el séptimo de la semana',
  },
  'planilla.bonificacion.jornada_parcial': { completa: 'Completa', proporcional: 'Proporcional a las horas' },
  'planilla.contratos.modalidad_temporal_predeterminada': {
    hecho: 'A plazo fijo por un hecho',
    fecha: 'A plazo fijo hasta una fecha',
  },
  'planilla.vacaciones.goce_partido': {
    pedir_motivo: 'Pedir el motivo desde la segunda parte',
    impedir_tercera: 'Pedir el motivo y no admitir una tercera parte',
  },
  'planilla.vacaciones.diario_tras_aumento': {
    promedio: 'El promedio de la ley',
    el_mayor: 'El mayor entre el promedio y lo pactado hoy',
  },
  'planilla.vacaciones.empresa_agricola_art_134': { si: 'Sí', no: 'No', segun_condicion: 'Según la condición' },
  'planilla.anticipos.separacion_de_funciones': { avisar: 'Avisar y dejar seguir', bloquear: 'Bloquear' },
  'planilla.anticipos.anular_abono_de_descuento_cubierto': {
    reabrir: 'Volver a cobrar el descuento',
    rechazar: 'No dejar anular',
  },
  'planilla.anticipos.tratamiento_de_condonacion': {
    ingreso_afecto_en_planilla: 'Sumarlo a la planilla como ingreso afecto a IGSS e ISR',
    solo_avisar: 'Solo avisar al contador',
  },
  'planilla.anticipos.tratamiento_de_condonacion_de_danos': {
    ingreso_afecto_en_planilla: 'Sumarlo a la planilla como ingreso afecto a IGSS e ISR',
    solo_avisar: 'Solo avisar al contador',
  },
  'planilla.descuentos.aumento_de_deuda': {
    avisar: 'Avisar y dejar seguir',
    exigir_constancia: 'Exigir la constancia del aumento',
  },
  'planilla.descuentos.forma_de_reintegro': {
    en_planilla: 'En la siguiente planilla',
    por_bancos: 'Por transferencia o cheque',
  },
  'planilla.retiros.tope': { por_pagar: 'Hasta lo pendiente de pago', sin_tope: 'Sin tope' },
  'planilla.retiros.separacion_de_funciones': { avisar: 'Avisar y dejar seguir', bloquear: 'Bloquear' },
  'planilla.isr.mes_de_retencion': { devengo: 'Mes de devengo', pago: 'Mes de pago' },
  'planilla.isr.pago_antes_del_cierre': { avisar: 'Avisar y dejar seguir', bloquear: 'Bloquear' },
  'planilla.declaraciones.con_alcance_parcial': { ocultar: 'Ocultar las cifras', permitir: 'Permitir' },
  'planilla.recibos_pdf.copias': { '1': '1 hoja (original)', '2': '2 hojas (original y copia)' },
  'planilla.carga_inicial.montos_en_revision': {
    ninguno: 'Ninguno, solo cantidades',
    totales: 'Totales por tipo de provisión',
  },
  'planilla.terminacion.inamovilidad_sin_autorizacion': {
    rechazar: 'Rechazar la terminación',
    avisar: 'Dejar pasar con aviso',
  },
  'planilla.terminacion.inamovilidad_fin_de_plazo': {
    avisar: 'Dejar pasar con aviso',
    rechazar: 'Rechazar la terminación',
  },
};
