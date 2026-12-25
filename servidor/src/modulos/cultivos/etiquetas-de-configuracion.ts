import type { EtiquetasDeConfiguracion } from '../core/modulos-sistema/etiquetas-de-configuracion.js';

/** Cómo se lee en pantalla cada opción de las variables de opciones fijas. */
export const ETIQUETAS_DE_CULTIVOS: EtiquetasDeConfiguracion = {
  'cultivos.jornales.origen': { cultivos: 'De Cultivos', planilla: 'De Planilla' },
  'cultivos.divisiones.costo_anterior_a_la_division': {
    repartir: 'Repartir entre los dos ciclos',
    al_origen: 'Dejar en el ciclo de origen',
  },
  'cultivos.cosecha.valuacion': { costo: 'Al costo' },
  'cultivos.cosecha.costo_provisional': { estimado: 'Estimado', acumulado: 'Acumulado a la fecha' },
  'cultivos.asignaciones.ya_contado_mayor_que_el_saldo': {
    avisar: 'Avisar y pedir confirmación',
    bloquear: 'No dejar',
  },
  'cultivos.reparto.base': { superficie_util_por_dias: 'Superficie útil por días', solo_sembrado: 'Solo lo sembrado' },
  'cultivos.cosechas.pedir_parcela': {
    opcional: 'Opcional',
    obligatoria: 'Obligatoria',
    no_pedir: 'No preguntarla',
  },
  'cultivos.renta_en_especie.base_de_la_cosecha': {
    parcela_anotada: 'La parcela anotada en la cosecha',
    area_sembrada: 'Todo repartido por área sembrada',
  },
  'cultivos.cosechas.coproducto_aparte': {
    equivalente_por_valor: 'Costo del principal según su precio',
    valor_neto: 'Valor neto de venta',
    rechazar: 'No aceptarla',
  },
  'cultivos.cosechas.subproducto_aparte': {
    valor_neto_con_tope: 'Valor neto de venta, hasta el saldo del ciclo',
    sin_valor: 'Costo cero',
    rechazar: 'No aceptarla',
  },
  'cultivos.cosechas.subproducto_tras_cierre': {
    rechazar: 'No recibirlo',
    costo_cero: 'Recibir a costo cero',
    otros_ingresos: 'Recibir como otros ingresos',
  },
  'cultivos.cosechas.sin_produccion_esperada': { avisar: 'Avisar y dejar seguir', bloquear: 'Bloquear' },
  'cultivos.cierre.fecha_sugerida': { ultimo_movimiento: 'La del último movimiento', hoy: 'La de hoy' },
  'cultivos.cierre.reabrir_con_parcela_ocupada': {
    por_fechas_reales: 'Permitir según las fechas reales',
    rechazar: 'No dejar reabrir',
  },
  'cultivos.renta_en_especie.fecha_contable': { ultimo_dia: 'Último día del mes', primer_dia: 'Primer día del mes' },
  'cultivos.renta_en_especie.tope_por_cosecha': {
    por_temporada: 'Por temporada',
    por_ciclo: 'Por ciclo',
    sin_tope_con_aviso: 'Sin tope, solo aviso',
  },
  'cultivos.renta_en_especie.porcentaje': {
    a_la_cosecha: 'A la cosecha',
    estimado_mensual_con_ajuste: 'Estimada por mes, con ajuste',
  },
  'cultivos.renta_en_especie.ajuste_al_cerrar': {
    automatico: 'Ajuste automático',
    exigir_manual: 'Exigir corregir a mano',
  },
  'cultivos.renta_en_especie.fuera_de_la_vida_del_ciclo': { bloquear: 'Bloquear', avisar: 'Solo avisar' },
  'cultivos.renta_en_especie.articulo_distinto': { avisar: 'Avisar y pedir confirmación', bloquear: 'Bloquear' },
  'cultivos.depreciacion.al_reabrir_activos_fijos': {
    bloquear: 'No dejar reabrir',
    anular_cargos: 'Anular los cargos',
  },
};
