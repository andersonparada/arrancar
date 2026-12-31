/** Lo que se advierte antes de decir «No la voy a repetir», sin Vue. */
import type { NotaDeVenta } from '../../servicios/notas-de-venta.api';

export interface EdicionDeDescarte {
  motivo: string;
  /** «si», «no» o sin contestar; solo en las devoluciones. */
  mercaderiaEnBodega: '' | 'si' | 'no';
}

export const descarteVacio = (): EdicionDeDescarte => ({ motivo: '', mercaderiaEnBodega: '' });

export const resumenDelDescarteDeNota = ({ clase }: NotaDeVenta): string =>
  clase === 'debito'
    ? 'La venta queda como está. Si ese cobro ya se hizo, necesita su documento y paga IVA.'
    : 'La venta queda como está: el cliente seguirá debiendo el total, aunque se le haya prometido la rebaja.';

export const RESUMEN_DEL_DESCARTE_DE_DEVOLUCION = 'La venta, el inventario y la deuda del cliente quedan como están.';

export const PREGUNTA_DE_LA_BODEGA = '¿La mercadería ya está en la bodega?';

export const avisoDeLaBodega = ({ mercaderiaEnBodega }: EdicionDeDescarte): string | null =>
  mercaderiaEnBodega === 'si'
    ? 'Entonces lo correcto es repetir la nota: si la descarta, faltará mercadería en el inventario y el cliente seguirá debiendo de más.'
    : null;

export const erroresDelDescarte = (edicion: EdicionDeDescarte, preguntaPorBodega: boolean): Record<string, string> => ({
  ...(edicion.motivo.trim().length < 5 && { motivo: 'Escriba el motivo (al menos 5 letras)' }),
  ...(preguntaPorBodega && !edicion.mercaderiaEnBodega && { mercaderiaEnBodega: 'Conteste sí o no' }),
});
