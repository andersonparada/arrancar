import type { ReciboImprimible } from '../dto/impresion.dto.js';

/*
 * El texto de la versión 1 de la constancia de liquidación, copiado aquí y no importado de otros archivos: una constancia
 * emitida con la versión 1 se reimprime con estas palabras aunque el resto del código cambie (docs/modulos/diseno-planilla.md
 * §26.2 condición c). NO se edita: una redacción nueva es la versión 2 (otra copia) y solo la usan las emisiones nuevas.
 * `texto-congelado-de-la-constancia.prueba.ts` guarda la huella del texto completo y falla si algo cambia.
 */

/**
 * Lo que va sobre la firma de la constancia. No lleva cláusulas de renuncia ni «nada se me adeuda»: lo que el trabajador
 * no puede renunciar no se pide firmado (CT art. 12; Constitución art. 106).
 */
export const LEYENDA_V1 =
  'Esta constancia detalla lo liquidado a la fecha de fin de la relación. Firmarla acredita que se entregó este detalle y no significa renunciar a ningún derecho que la ley reconoce al trabajador.';

export const NOMBRE_DE_LA_PRESTACION_V1 = {
  aguinaldo: 'Aguinaldo',
  bono_14: 'Bono 14',
  vacaciones: 'Vacaciones',
} as const;

/** Los avisos del recibo que el trabajador debe ver escritos en su constancia. */
export const NOTA_DEL_AVISO_V1: Record<string, string> = {
  prestaciones_fuera_de_este_documento: 'Hay prestaciones que se liquidan fuera de este documento.',
  indemnizacion_fuera_del_sistema: 'La indemnización, si corresponde, se liquida fuera de este documento.',
  prestacion_post_mortem_fuera_del_sistema: 'La prestación por fallecimiento se liquida fuera de este documento.',
  vacaciones_de_anios_anteriores_por_revisar: 'Las vacaciones de años anteriores se revisan fuera de este documento.',
  periodo_anterior_sin_historial:
    'El aguinaldo o el Bono 14 de un período anterior, sin historial en el sistema, se liquida fuera de este documento.',
  prestacion_por_condicion_por_revisar:
    'La condición de la persona paga Aguinaldo o Bono 14 como concepto fijo: revise que no se pague dos veces.',
  pago_mayor_que_el_pendiente_del_saldo:
    'Lo pagado después del corte del saldo inicial supera lo que estaba pendiente: el excedente no se descuenta de esta liquidación.',
  sin_historial_completo:
    'ATENCIÓN: la relación empezó antes de que existiera historial en el sistema y no hay saldo inicial declarado: lo liquidado puede estar incompleto y debe revisarse antes de firmar.',
};

/** Avisos que la constancia pone al principio, antes del detalle de las prestaciones (§26.7). */
export const AVISOS_DESTACADOS_V1: ReadonlySet<string> = new Set(['sin_historial_completo']);

export const LINEA_DE_EMBARGO_V1 =
  'Si la persona tiene embargo judicial, retenga lo que ordena el juzgado e infórmele la terminación.';

const SIN_CUOTA_POR_NO_AFILIADO_V1 = 'Trabajador no afiliado al IGSS: no se descontó la cuota laboral.';
const SIN_CUOTA_POR_EMPRESA_V1 = 'La empresa no cotizó al IGSS en este período: no se descontó la cuota laboral.';

/** Las notas del IGSS de la boleta, con las palabras de la versión 1. */
export const notasDelIgssV1 = (recibo: ReciboImprimible): string[] => {
  if (!recibo.afiliadoIgss) return [SIN_CUOTA_POR_NO_AFILIADO_V1];
  return recibo.cotizaIgss ? [] : [SIN_CUOTA_POR_EMPRESA_V1];
};
