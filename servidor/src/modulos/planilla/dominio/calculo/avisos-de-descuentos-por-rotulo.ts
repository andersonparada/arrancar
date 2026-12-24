import type { AvisoDeRecibo } from './salida.js';

/**
 * Cómo sale un aviso de los descuentos para quien no tiene `planilla.embargos.ver` (P-14 d):
 * `por_revisar` se cambia por el aviso neutro (su código o su texto dirían la clase del embargo), `sin_detalle` conserva el
 * código sin datos e `igual` no es de embargos y sale completo.
 */
export type TratamientoDelAviso = 'por_revisar' | 'sin_detalle' | 'igual';

/** Los códigos de los avisos de descuentos del recibo. Es una lista cerrada: uno nuevo se clasifica abajo o no compila. */
export type CodigoDeAvisoDeDescuentos =
  | 'indemnizacion_no_embargable'
  | 'embargo_sin_minimo_conocido'
  | 'jornada_supuesta_en_el_piso'
  | 'embargo_sin_margen'
  | 'embargo_excede_limite'
  | 'embargo_fijado_excede_limite'
  | 'embargo_fijado_desplaza_prelacion'
  | 'embargos_del_mismo_dia'
  | 'alimentos_sin_cabida'
  | 'embargo_activo_en_terminacion'
  | 'cuota_del_mes_ya_cubierta'
  | 'cuota_del_mes_con_faltante'
  | 'neto_bajo_minimo_por_embargo'
  | 'configuracion_de_embargos_no_permitida'
  | 'saldo_de_deuda_sin_cubrir'
  | 'limite_de_voluntarios_sobre_el_tope'
  | 'ajuste_reducido_al_limite_legal';

export const TRATAMIENTO_DE_AVISOS_DE_DESCUENTOS: Record<CodigoDeAvisoDeDescuentos, TratamientoDelAviso> = {
  indemnizacion_no_embargable: 'por_revisar',
  embargo_sin_minimo_conocido: 'por_revisar',
  jornada_supuesta_en_el_piso: 'por_revisar',
  embargo_sin_margen: 'sin_detalle',
  embargo_excede_limite: 'sin_detalle',
  embargo_fijado_excede_limite: 'sin_detalle',
  embargo_fijado_desplaza_prelacion: 'sin_detalle',
  embargos_del_mismo_dia: 'sin_detalle',
  alimentos_sin_cabida: 'por_revisar',
  embargo_activo_en_terminacion: 'sin_detalle',
  cuota_del_mes_ya_cubierta: 'sin_detalle',
  cuota_del_mes_con_faltante: 'sin_detalle',
  neto_bajo_minimo_por_embargo: 'sin_detalle',
  configuracion_de_embargos_no_permitida: 'sin_detalle',
  saldo_de_deuda_sin_cubrir: 'igual',
  limite_de_voluntarios_sobre_el_tope: 'igual',
  ajuste_reducido_al_limite_legal: 'igual',
};

/** El aviso neutro que reemplaza a los que dirían la clase del embargo. No se guarda en el recibo. */
export const AVISO_DE_EMBARGO_POR_REVISAR = 'embargo_por_revisar';

export const avisoDeDescuentos = (codigo: CodigoDeAvisoDeDescuentos, detalle: string | null = null): AvisoDeRecibo => ({
  codigo,
  detalle,
});
