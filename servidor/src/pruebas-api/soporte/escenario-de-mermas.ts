import { expect } from 'vitest';
import { abrirConteo, cerrarConteo, contar, type EscenarioDeConteosApi } from './escenario-de-conteos.js';
import { crearArticulo, crearBodega, entrada } from './escenario-de-kardex.js';
import { pdf } from './escenarios-de-estado-de-cuenta.js';

export const MERMAS = '/api/inventarios/mermas';

export interface CasoDeMerma {
  bodegaId: string;
  articuloId: string;
}

export async function contarYCerrarCaso(
  c: EscenarioDeConteosApi,
  { bodegaId, articuloId }: CasoDeMerma,
  { contado, fecha }: { contado: string; fecha: string },
) {
  const dueno = c.e.cuenta.propietario;
  const abierto = await abrirConteo(dueno, bodegaId, { fecha });
  expect(abierto.estado, JSON.stringify(abierto.cuerpo)).toBe(201);
  await contar(dueno, abierto.cuerpo.id, { articuloId, contado });
  const cerrado = await cerrarConteo(dueno, abierto.cuerpo.id);
  expect(cerrado.estado, JSON.stringify(cerrado.cuerpo)).toBe(200);
  return cerrado.cuerpo;
}

/** Una bodega con un artículo y 200 lb a Q2.00, ya contado una vez sin diferencias. */
export async function prepararCasoDeMerma(
  c: EscenarioDeConteosApi,
  cambios: Record<string, unknown> = {},
): Promise<CasoDeMerma> {
  const dueno = c.e.cuenta.propietario;
  const bodegaId = await crearBodega(dueno);
  const articuloId = await crearArticulo(dueno, c.e.referencias, cambios);
  await entrada(dueno, {
    bodegaId,
    fecha: '2026-03-01',
    renglones: [{ articuloId, cantidad: '200', costoTotal: '400.00' }],
  });
  await contarYCerrarCaso(c, { bodegaId, articuloId }, { contado: '200', fecha: '2026-03-05' });
  return { bodegaId, articuloId };
}

/**
 * Registra para el artículo un dictamen del 2 % o, con `respaldo: 'control'`, un porcentaje sin dictamen. Devuelve su
 * id; `cambios` permite otras fechas.
 */
export async function dictaminarCaso(
  c: EscenarioDeConteosApi,
  { articuloId }: CasoDeMerma,
  { respaldo = 'dictamen', ...cambios }: { respaldo?: 'dictamen' | 'control'; valeHasta?: string } = {},
): Promise<string> {
  const dueno = c.e.cuenta.propietario;
  const datos = { respaldo, valeDesde: '2026-02-01', articulos: [{ articuloId, porcentaje: '2' }] };
  const dictamen =
    respaldo === 'control'
      ? {}
      : {
          emisor: 'Instituto de Alimentos',
          tipoDeEmisor: 'institucion',
          fechaDelDictamen: '2026-01-15',
          archivoId: (await dueno.subirImagen('POST', `${MERMAS}/dictamenes`, pdf('dictamen.pdf'))).cuerpo.archivoId,
        };
  const creado = await dueno.post(MERMAS, { ...datos, ...dictamen, ...cambios });
  expect(creado.estado, JSON.stringify(creado.cuerpo)).toBe(201);
  return creado.cuerpo.id;
}
