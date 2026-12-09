import { expect } from 'vitest';
import { crearReferencias, datosDeArticulo, type ReferenciasDeArticulo } from './inventarios.soporte.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import type { CuentaDePrueba } from './soporte/escenarios.js';

export const BASE_DE_CULTIVOS = '/api/cultivos';
export const MODULOS_DE_CULTIVOS = ['terceros', 'libro-de-compras', 'inventarios', 'parcelas', 'cultivos'];

export interface RegistroDeCatalogo {
  id: string;
  nombre: string;
  [campo: string]: unknown;
}

export const listarCatalogo = async (usuario: CuentaDePrueba, ruta: string) =>
  (await usuario.propietario.get(`${BASE_DE_CULTIVOS}/${ruta}`)).cuerpo as RegistroDeCatalogo[];

/** Lo que quedó en la auditoría para ese registro, en orden. */
export async function auditoriaDe(registroId: string) {
  return comoPropietario<{ accion: string; recurso: string }>(
    'select accion, recurso from core.auditoria where registro_id = $1 order by creado_en',
    [registroId],
  );
}

/** Crea un artículo de Inventarios de ese tipo en la cuenta, con sus referencias ya registradas. */
export async function crearArticuloDe(
  usuario: CuentaDePrueba,
  referencias: ReferenciasDeArticulo,
  cambios: Record<string, unknown>,
): Promise<string> {
  const creado = await usuario.propietario.post('/api/inventarios/articulos', datosDeArticulo(referencias, cambios));
  expect(creado.estado).toBe(201);
  return creado.cuerpo.id as string;
}

export { crearReferencias, usarEntornoApi };
