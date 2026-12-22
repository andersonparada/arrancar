import type { ConstanciaDeEntrega } from '../pagos/datos-de-pago.js';

/** Las dos formas en que un anticipo sale en efectivo y deja constancia de entrega (§37.20). */
export const FORMAS_DE_ENTREGA = ['efectivo_sin_banco', 'efectivo_de_retiro'] as const;

export type FormaDeEntrega = (typeof FORMAS_DE_ENTREGA)[number];

/** Una entrega de un anticipo en efectivo, con la firma o huella de quien lo recibió. */
export interface EntregaDeAnticipo {
  id: string;
  descuentoId: string;
  forma: FormaDeEntrega;
  retiroId: string | null;
  montoCentavos: number;
  /** Nulo mientras está asignado al retiro y sin entregar. */
  entregadoEn: Date | null;
  entregadoPor: string | null;
  constancia: ConstanciaDeEntrega | null;
  vigente: boolean;
  /** Quien la asignó al retiro o, sin Bancos, quien pagó. */
  asignadaPor: string | null;
}
