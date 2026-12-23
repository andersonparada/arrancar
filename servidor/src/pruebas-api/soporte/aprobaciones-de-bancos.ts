import { expect } from 'vitest';
import type { EntornoApi } from './entorno-api.js';

/** Dos niveles en quetzales: de Q250.00 una persona; de Q1,000.00 dos. */
export const NIVELES_DE_PRUEBA = [
  { desde: '250.00', aprobadores: 1 },
  { desde: '1000.00', aprobadores: 2 },
];

/** Las variables de control se cambian con motivo (AB-8). */
export const MOTIVO = 'Prueba';

/**
 * Pone las variables `bancos.aprobaciones.<nombre>` de la empresa (soporte las cambia con la empresa activa); un valor
 * `null` quita lo puesto y vuelve al predeterminado.
 */
export async function fijarAprobaciones(
  entorno: EntornoApi,
  empresaId: string,
  valores: Record<string, unknown>,
): Promise<void> {
  await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId });
  for (const [nombre, valor] of Object.entries(valores)) {
    const ruta = `/api/configuracion/bancos.aprobaciones.${nombre}`;
    const respuesta =
      valor === null
        ? await entorno.soporte.delete(`${ruta}?nivel=empresa&motivo=${MOTIVO}`)
        : await entorno.soporte.put(ruta, { nivel: 'empresa', valor, motivo: MOTIVO });
    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(204);
  }
}

/** Todo apagado y con los valores de fábrica: lo que cada prueba parte de encontrar. */
export const SIN_APROBACIONES = {
  cheques: null,
  notas_de_debito: null,
  transferencias: null,
  niveles: null,
  acumular_por: null,
};
