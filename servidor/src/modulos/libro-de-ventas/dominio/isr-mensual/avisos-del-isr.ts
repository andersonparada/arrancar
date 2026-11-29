import type { ClasificacionDelIsr, FilaDelIsr } from './clasificacion-del-isr.js';

export const AVISO_DE_RETENCION_SIN_CONSTANCIA =
  'Hay facturas de clientes que retienen sin constancia al cierre del mes. Si el cliente no retiene, usted debe pagar ese ISR (con multa e intereses si ya venció).';
export const AVISO_DE_POSIBLE_PAGO_DOBLE =
  'Posible pago doble: una factura que se pagó como pago directo ahora tiene retención. Rectifique o pida la devolución.';

/** Lo que se guardó de cada factura al marcar el mes como pagado. */
export interface ClasificacionGuardada {
  documentoId: string;
  clasificacion: ClasificacionDelIsr;
}

export interface EntradaDeAvisos {
  filas: FilaDelIsr[];
  /** El mes ya terminó: las retenciones que faltan ya no son «por llegar». */
  mesCerrado: boolean;
  /** La foto del pago vigente del mes, si ya se marcó como pagado. */
  pagado: ClasificacionGuardada[] | null;
}

/** Los avisos del ISR mensual (§7.6, V-6): retención sin constancia al cierre y posible pago doble. */
export function avisosDelIsr({ filas, mesCerrado, pagado }: EntradaDeAvisos): string[] {
  const avisos: string[] = [];
  const sinConstancia = filas.some((f) => f.retencion !== null && f.retencion !== 'con_constancia');
  if (mesCerrado && sinConstancia) avisos.push(AVISO_DE_RETENCION_SIN_CONSTANCIA);
  if (pagado && hayPagoDoble(filas, pagado)) avisos.push(AVISO_DE_POSIBLE_PAGO_DOBLE);
  return avisos;
}

/** Una factura pagada como pago directo que hoy es sujeta a retención: el cliente retuvo lo que ya se pagó. */
function hayPagoDoble(filas: FilaDelIsr[], pagado: ClasificacionGuardada[]): boolean {
  const alPagar = new Map(pagado.map((p) => [p.documentoId, p.clasificacion]));
  return filas.some((f) => f.clasificacion === 'sujeta_a_retencion' && alPagar.get(f.documentoId) === 'pago_directo');
}
