import { expect } from 'vitest';
import type { EscenarioDeVentas } from './escenario-de-ventas.js';

export const RUTA_RETENCIONES = '/api/libro-de-ventas/retenciones';
export const RUTA_CONSTANCIAS = '/api/libro-de-ventas/constancias';

/** Cambia los datos fiscales del cliente del escenario (su sección del formulario de Clientes): si retiene y qué. */
export async function hacerAgenteElCliente(
  escenario: Pick<EscenarioDeVentas, 'cuenta' | 'terceroId'>,
  datos: Record<string, unknown>,
) {
  const respuesta = await escenario.cuenta.propietario.put(`/api/terceros/${escenario.terceroId}/cliente`, {
    clase: 'directo',
    secciones: { 'libro-de-ventas': datos },
  });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
}
