import { expect } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import type { CuentaDePrueba } from './soporte/escenarios.js';

export const RUTA_DE_CONTEOS = '/api/ganaderia/conteos';

let n = 0;

/** Da de alta una vaca propia en la finca y devuelve su id; `cambios` pisa lo que la prueba necesite. */
export async function nuevoAnimalDeConteo(
  cuenta: CuentaDePrueba,
  localidadId: string,
  cambios: Record<string, unknown> = {},
): Promise<string> {
  const creado = await cuenta.propietario.post('/api/ganaderia/animales', {
    arete: `CON-${++n}`,
    especie: 'bovino',
    sexo: 'hembra',
    proposito: 'cria',
    categoria: 'vaca',
    fechaDeNacimiento: '2022-03-01',
    fechaDeAlta: '2026-09-01',
    localidadId,
    ...cambios,
  });
  expect(creado.estado).toBe(201);
  return creado.cuerpo.animal.id as string;
}

/** Abre un conteo de la finca (por omisión el 2026-12-10) y devuelve su id. */
export async function abrirConteo(
  cuenta: CuentaDePrueba,
  localidadId: string,
  cambios: Record<string, unknown> = {},
): Promise<string> {
  const creado = await cuenta.propietario.post(RUTA_DE_CONTEOS, {
    localidadId,
    fecha: '2026-12-10',
    responsable: 'Don Pedro',
    ...cambios,
  });
  expect(creado.estado).toBe(201);
  return creado.cuerpo.id as string;
}

/** Una línea de conteo de vacas propias. */
export const vacas = (cabezasContadas: number, cambios: Record<string, unknown> = {}) => ({
  especie: 'bovino',
  categoria: 'vaca',
  propiedad: 'propio',
  cabezasContadas,
  ...cambios,
});

export const contarEnConteo = (usuario: ClienteApi, id: string, lineas: unknown[]) =>
  usuario.put(`${RUTA_DE_CONTEOS}/${id}/lineas`, { lineas });

/** Un potrero de la finca (para contar por potrero). */
export async function nuevoPotreroDeConteo(
  cuenta: CuentaDePrueba,
  datos: { localidadId: string; tipoId: string; codigo: string },
): Promise<string> {
  const cuerpo = {
    localidadId: datos.localidadId,
    tipoId: datos.tipoId,
    codigo: datos.codigo,
    nombre: datos.codigo,
    formaDeTenencia: 'propia',
  };
  const creada = await cuenta.propietario.post('/api/parcelas/parcelas', cuerpo);
  expect(creada.estado).toBe(201);
  return creada.cuerpo.id as string;
}
