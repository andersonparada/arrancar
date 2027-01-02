/** Con qué se pagó. `contador`: el contador ya hizo la partida, así que no genera otra. */
export const FORMAS_DE_PAGO = ['efectivo', 'banco', 'propietario', 'por_aclarar'] as const;
export type FormaDePago = (typeof FORMAS_DE_PAGO)[number];

/** Con qué se puede aclarar un pago que quedó en «No sé todavía». */
export const FORMAS_DE_ACLARAR = ['efectivo', 'banco', 'propietario', 'contador'] as const;
export type FormaDeAclarar = (typeof FORMAS_DE_ACLARAR)[number];
export type FormaGuardada = FormaDePago | 'contador';

export type SentidoDelPago = 'pago' | 'devolucion';

/** Cuando no se retuvo: la empresa absorbe el impuesto o se lo cobrará al proveedor. */
export const TRATOS_DE_LA_RETENCION = ['absorbida', 'por_cobrar'] as const;
export type TratoDeLaRetencion = (typeof TRATOS_DE_LA_RETENCION)[number];

/** Por dónde salió el dinero que puso el dueño o un socio (se pregunta desde el límite de bancarización). */
export const MEDIOS_DEL_TERCERO = ['banco', 'efectivo'] as const;
export type MedioDelTercero = (typeof MEDIOS_DEL_TERCERO)[number];

/** Con cajas de turno y dinero guardado a la vez hay que decir de dónde salió. */
export const ORIGENES_DEL_EFECTIVO = ['guardado', 'turno'] as const;
export type OrigenDelEfectivo = (typeof ORIGENES_DEL_EFECTIVO)[number];

/** Un pago (o devolución) de un documento cuyo destino es el propio libro. Dinero en centavos, en quetzales. */
export interface PagoDeDocumento {
  id: string;
  documentoId: string;
  /** La nota de crédito que originó la devolución. */
  notaId: string | null;
  sentido: SentidoDelPago;
  forma: FormaGuardada;
  fecha: string;
  /** Lo que de verdad se entregó o se recibió de vuelta. */
  monto: number;
  retencionNoPracticada: number;
  tratoDeLaRetencion: TratoDeLaRetencion | null;
  movimientoBancarioId: string | null;
  medioDelTercero: MedioDelTercero | null;
  conDineroGuardado: boolean;
  /** La salida o la entrada la hizo el sistema; `false` con `conDineroGuardado` es un pago anotado a mano. */
  conMovimientoGuardado: boolean;
  sinBancarizar: boolean;
  observacion: string | null;
  /** El pago que este corrige o aclara. */
  corrigeAId: string | null;
  esAclaracion: boolean;
}
