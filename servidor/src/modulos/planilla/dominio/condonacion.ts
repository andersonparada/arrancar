/** Qué hace Planilla con lo condonado (`planilla.anticipos.tratamiento_de_condonacion`, `diseno-planilla.md` §37.15). */
export const TRATAMIENTOS_DE_CONDONACION = ['ingreso_afecto_en_planilla', 'solo_avisar'] as const;
/** La acción que condonó: la entrada de la auditoría que la acompaña. */
export const ORIGENES_DE_CONDONACION = ['terminar', 'anular', 'corregir'] as const;

export const ESTADOS_DE_CONDONACION = ['vigente', 'anulada'] as const;

export type EstadoDeCondonacion = (typeof ESTADOS_DE_CONDONACION)[number];
export type TratamientoDeCondonacion = (typeof TRATAMIENTOS_DE_CONDONACION)[number];
export type OrigenDeCondonacion = (typeof ORIGENES_DE_CONDONACION)[number];

/** Una condonación registrada: solo se agrega (§37.5 f). `montoCentavos` es nulo cuando el saldo se desconoce. */
export interface CondonacionRegistrada {
  id: string;
  descuentoId: string;
  origen: OrigenDeCondonacion;
  fecha: string;
  montoCentavos: number | null;
  motivo: string;
  tratamiento: TratamientoDeCondonacion;
  /** La novedad del ingreso afecto, si el tratamiento la genera. */
  novedadId: string | null;
}

/** Una condonación ya guardada: su estado y quién la registró (para la separación de funciones). */
export interface CondonacionGuardada extends CondonacionRegistrada {
  estado: EstadoDeCondonacion;
  registradaPor: string | null;
  /** Solo en el listado de una anulada: cuándo, por qué y quién la anuló (`en` es el momento exacto, ISO). */
  anulacion?: { fecha: string; motivo: string; por: string | null; en: string } | null;
}
