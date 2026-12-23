import type { ClasificacionDelIsr, FilaDelIsr } from './clasificacion-del-isr.js';

export const AVISO_DE_RETENCION_SIN_CONSTANCIA =
  'Hay facturas de clientes que retienen sin constancia al cierre del mes. Si el cliente no retiene, usted debe pagar ese ISR (con multa e intereses si ya venció).';
export const AVISO_DE_POSIBLE_PAGO_DOBLE =
  'Posible pago doble: una factura que se pagó como pago directo ahora tiene retención. Rectifique o pida la devolución.';

export const AVISO_DE_FALTA_PAGAR = 'Falta pagar: una factura que contaba con retención ahora es de pago directo.';

/** Lo que se guardó de cada factura al marcar el mes como pagado. */
export interface ClasificacionGuardada {
  documentoId: string;
  clasificacion: ClasificacionDelIsr;
}

interface Cambio {
  antes: ClasificacionDelIsr;
  ahora: ClasificacionDelIsr;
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
  if (pagado && cambiaron(filas, pagado, { antes: 'pago_directo', ahora: 'sujeta_a_retencion' }))
    avisos.push(AVISO_DE_POSIBLE_PAGO_DOBLE);
  if (pagado && cambiaron(filas, pagado, { antes: 'sujeta_a_retencion', ahora: 'pago_directo' }))
    avisos.push(AVISO_DE_FALTA_PAGAR);
  return avisos;
}

/**
 * Alguna factura del mes pagado cambió de `antes` a `ahora`: de directo a retención, el cliente retuvo lo que ya se
 * pagó; al revés, falta pagar su ISR.
 */
function cambiaron(filas: FilaDelIsr[], pagado: ClasificacionGuardada[], { antes, ahora }: Cambio): boolean {
  const alPagar = new Map(pagado.map((p) => [p.documentoId, p.clasificacion]));
  return filas.some((f) => f.clasificacion === ahora && alPagar.get(f.documentoId) === antes);
}
