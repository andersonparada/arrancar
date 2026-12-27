/** Las resoluciones y la única autorización de segunda persona de los embargos (`docs/modulos/diseno-planilla.md` §43.3). */
export const TIPOS_DE_RESOLUCION = [
  'reparto',
  'levantamiento',
  'entrega',
  'reduccion_o_aclaracion',
  'sobre_lo_retenido',
  'no_pagar',
] as const;
export type TipoDeResolucion = (typeof TIPOS_DE_RESOLUCION)[number];

export const DESTINOS_DE_LO_RETENIDO = [
  'devolver_al_trabajador',
  'entregar_al_acreedor',
  'entregar_al_juzgado',
  'no_lo_dice',
] as const;
export type DestinoDeLoRetenido = (typeof DESTINOS_DE_LO_RETENIDO)[number];

export const FIRMEZAS = ['consta', 'no_consta', 'ordena_cumplir_ya'] as const;
export type Firmeza = (typeof FIRMEZAS)[number];

export const TIPOS_DE_AUTORIZACION = [
  'liberar',
  'reasignar',
  'devolver',
  'cambiar_entrega',
  'corregir_recepcion',
  'corregir_alimentos_atrasados',
  'corregir_alcance',
  'corregir_lo_que_pide',
  'alta_anterior',
  'terminar',
  'anular',
  'quitar_autorizacion',
  'terminar_por_error',
  'corregir_clase',
  'devolver_de_mas',
] as const;
export type TipoDeAutorizacion = (typeof TIPOS_DE_AUTORIZACION)[number];

/**
 * Las columnas que cada tipo de autorización puede cambiar, con los nombres de la base: la misma lista de
 * `planilla.columnas_de_autorizacion`. Los tipos que cierran o no cambian datos no figuran.
 */
export const COLUMNAS_DE_AUTORIZACION: Partial<Record<TipoDeAutorizacion, readonly string[]>> = {
  cambiar_entrega: ['entrega_ordenada', 'receptor_ordenado', 'cuenta_de_entrega'],
  corregir_recepcion: ['fecha_de_notificacion'],
  corregir_alimentos_atrasados: ['alimentos_atrasados_desde', 'trae_atrasos', 'monto_de_atrasos'],
  corregir_alcance: ['inicio_segun_el_oficio', 'rige_desde', 'alcanza_lo_retenido'],
  corregir_lo_que_pide: [
    'forma',
    'cuota',
    'porcentaje',
    'monto_total',
    'fecha_de_inicio',
    'incluye_bonificacion',
    'alcanza_aguinaldo_y_bono14',
    'en_la_liquidacion',
    'monto_en_la_liquidacion',
    'alcanza_indemnizacion',
  ],
  corregir_clase: [
    'clase',
    'concepto_id',
    'alcanza_indemnizacion',
    'alimentos_atrasados_desde',
    'trae_atrasos',
    'monto_de_atrasos',
    'inicio_segun_el_oficio',
    'rige_desde',
    'alcanza_lo_retenido',
  ],
};

/** Por qué se le devuelve al trabajador sin una resolución que lo ordene; la decide el servidor (PL-EMB-2b). */
export const CAUSAS_DE_DEVOLUCION = [
  'sobre_el_limite',
  'sobre_lo_ordenado',
  'fuente_no_embargable',
  'error_de_registro',
  'tras_el_cese',
] as const;
export type CausaDeDevolucion = (typeof CAUSAS_DE_DEVOLUCION)[number];

export const ESTADOS_DE_AUTORIZACION = ['solicitada', 'autorizada', 'rechazada', 'retirada', 'sin_efecto'] as const;
export type EstadoDeAutorizacion = (typeof ESTADOS_DE_AUTORIZACION)[number];

/** El dato de antes y el de después, con los nombres de las columnas de la base: el disparador los compara uno a uno. */
export const ENTREGAS_VISTAS = ['al_beneficiario', 'a_una_cuenta', 'al_juzgado'] as const;
export type EntregaVista = (typeof ENTREGAS_VISTAS)[number];

export interface CambioAutorizado {
  anterior: Record<string, unknown>;
  nuevo: Record<string, unknown>;
}

export const ASUNTOS_DE_INFORME = ['no_alcanza', 'disputa', 'pide_aclaracion', 'otro'] as const;
export type AsuntoDeInforme = (typeof ASUNTOS_DE_INFORME)[number];

export const MEDIOS_DE_INFORME = ['en_persona', 'correo', 'mensajeria', 'otro'] as const;
export type MedioDeInforme = (typeof MEDIOS_DE_INFORME)[number];
