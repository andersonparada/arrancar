import { randomUUID } from 'node:crypto';
import { expect } from 'vitest';
import { HOY } from './escenario-de-documentos.js';
import type { EscenarioDeRecepciones } from './escenario-de-recepciones.js';

export const RUTA_POR_FACTURAR = '/api/inventarios/entradas-por-facturar';
export const RUTA_DEVOLUCIONES_SIN_FACTURA = '/api/inventarios/devoluciones-por-facturar';

export const PERMISOS_POR_FACTURAR = ['ver', 'crear', 'devolver', 'ligar', 'dar-de-baja'].map(
  (a) => `inventarios.entradas-por-facturar.${a}`,
);

/** Lo que manda la pantalla: cada renglón con su precio (el total de la línea, con IVA) o sin él. */
export function cuerpoDeEntrada(
  e: EscenarioDeRecepciones,
  renglones: {
    articuloId?: string;
    cantidad: string;
    monto?: string | null;
    combustible?: { combustibleId: string; galones: string };
  }[],
  cambios: Record<string, unknown> = {},
) {
  return {
    fecha: HOY,
    bodegaId: e.bodegaId,
    proveedorId: e.proveedorId,
    claveDeIdempotencia: randomUUID(),
    renglones: renglones.map(({ articuloId = e.articuloId, cantidad, monto, combustible }) => ({
      articuloId,
      cantidad,
      precio: monto ? { monto, ...(combustible && { combustible }) } : null,
    })),
    ...cambios,
  };
}

/** Anota una entrada y comprueba que se guardó. */
export async function anotar(
  e: EscenarioDeRecepciones,
  renglones: Parameters<typeof cuerpoDeEntrada>[1],
  cambios: Record<string, unknown> = {},
) {
  const respuesta = await e.cuenta.propietario.post(RUTA_POR_FACTURAR, cuerpoDeEntrada(e, renglones, cambios));
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo as Record<string, any>;
}

export const cuerpoDeDevolucion = (movimientoDeEntradaId: string, cantidad: string) => ({
  fecha: HOY,
  motivo: 'Llegó roto',
  seLaLlevo: 'El piloto',
  claveDeIdempotencia: randomUUID(),
  renglones: [{ movimientoDeEntradaId, cantidad }],
});
