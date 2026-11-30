/**
 * Eliminar un documento del libro al que apunta una venta o una certificación FEL falla por la llave de la base y el
 * libro lo traduce a `documento_con_venta` (LV-C, §25.17.8). Una tabla de apoyo hace lo que harán esas llaves.
 */
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { bdPropietario } from '../modulos/core/base-datos/sembrado-de-prueba.soporte.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  documentoDeVentaDePrueba,
  instalarCarteraFalsa,
  prepararEscenarioDeVentas,
  RUTA_DOCUMENTOS_DE_VENTA as RUTA,
  type EscenarioDeVentas,
} from './soporte/escenario-de-ventas.js';

const entorno = usarEntornoApi();
let escenario: EscenarioDeVentas;

beforeAll(async () => {
  instalarCarteraFalsa();
  escenario = await prepararEscenarioDeVentas(entorno, 'ventasconventa');
  await bdPropietario.execute(sql`drop table if exists libro_de_ventas.apoyo_con_venta`);
  await bdPropietario.execute(sql`
    create table libro_de_ventas.apoyo_con_venta (
      documento_id uuid not null constraint apoyo_con_venta_fk references libro_de_ventas.documentos (id)
    )`);
});

afterAll(async () => {
  await bdPropietario.execute(sql`drop table if exists libro_de_ventas.apoyo_con_venta`);
  vi.restoreAllMocks();
});

describe('eliminar un documento ligado a una venta', () => {
  it('responde documento_con_venta y el documento sigue en el libro', async () => {
    const propietario = escenario.cuenta.propietario;
    const venta = await propietario.post(RUTA, documentoDeVentaDePrueba(escenario, { serie: 'CVE', numero: '1' }));
    const id = venta.cuerpo.documento.id as string;
    await bdPropietario.execute(sql`insert into libro_de_ventas.apoyo_con_venta values (${id})`);

    const eliminacion = await propietario.delete(`${RUTA}/${id}`);
    const despues = await propietario.get(`${RUTA}/${id}`);

    expect(eliminacion.estado).toBe(422);
    expect(eliminacion.cuerpo.error.codigo).toBe('documento_con_venta');
    expect(despues.estado).toBe(200);
  });
});
