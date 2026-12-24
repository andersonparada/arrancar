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
] as const;
export type TipoDeAutorizacion = (typeof TIPOS_DE_AUTORIZACION)[number];

export const ESTADOS_DE_AUTORIZACION = ['solicitada', 'autorizada', 'rechazada', 'retirada', 'sin_efecto'] as const;
export type EstadoDeAutorizacion = (typeof ESTADOS_DE_AUTORIZACION)[number];

/** El dato de antes y el de después, con los nombres de las columnas de la base: el disparador los compara uno a uno. */
export interface CambioAutorizado {
  anterior: Record<string, unknown>;
  nuevo: Record<string, unknown>;
}

export const ASUNTOS_DE_INFORME = ['no_alcanza', 'disputa', 'pide_aclaracion', 'otro'] as const;
export type AsuntoDeInforme = (typeof ASUNTOS_DE_INFORME)[number];

export const MEDIOS_DE_INFORME = ['en_persona', 'correo', 'mensajeria', 'otro'] as const;
export type MedioDeInforme = (typeof MEDIOS_DE_INFORME)[number];
