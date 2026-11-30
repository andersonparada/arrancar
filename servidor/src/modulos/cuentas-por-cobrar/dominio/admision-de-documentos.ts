import type { ClaseDeDocumento } from './documento-por-cobrar.js';
import { CarteraApagada } from './errores.js';

const TIPOS_DE_NOTA = ['nota_de_credito', 'nota_de_debito', 'nota_de_abono'];

/** Cómo entra un documento a la cartera: normal, o como excepción (nota sobre una factura que ya estaba, con la cartera apagada). */
export type AdmisionDeDocumento = 'normal' | 'excepcion';

/** Lo que decide si la cartera admite un documento que le manda Libro de ventas. */
export interface DatosDeAdmision {
  carteraEncendida: boolean;
  tipo: string;
  clase: ClaseDeDocumento;
  /** La factura que corrige ya está en la cartera. */
  facturaEnCartera: boolean;
}

/**
 * Con la cartera encendida entra todo. Apagada, un documento nuevo no entra (VU-P5: la factura a crédito queda en
 * «Clientes sin auxiliar» del libro), pero una **nota sobre una factura que ya pasó por la cartera siempre se acepta**
 * como excepción, porque ningún interruptor impide registrar un hecho fiscal (§24.8-A).
 * @throws CarteraApagada si está apagada y el documento no es una nota sobre una factura de la cartera.
 */
export function admitirDocumento({ carteraEncendida, tipo, facturaEnCartera }: DatosDeAdmision): AdmisionDeDocumento {
  if (carteraEncendida) return 'normal';
  if (TIPOS_DE_NOTA.includes(tipo) && facturaEnCartera) return 'excepcion';
  throw new CarteraApagada();
}
