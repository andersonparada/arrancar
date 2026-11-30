/**
 * Prueba de integración (LV-C, migración 0007): el único `documentos_identidad_fel_unica` permite que otra tabla apunte
 * a un documento con su identidad FEL, y la base rechaza una identidad que no coincide. Se usa una tabla de apoyo que
 * hace lo que hará `certificaciones_fel` de Ventas y cobros.
 */
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bdPropietario } from '../../../core/base-datos/sembrado-de-prueba.soporte.js';
import { cerrarBase, documento, empresaA1, insertar, prepararBase, restriccionQueViola } from './documentos.soporte.js';

beforeAll(async () => {
  await prepararBase();
  await bdPropietario.execute(sql`
    create table libro_de_ventas.apoyo_identidad_fel (
      documento_id uuid not null, empresa_id uuid not null, autorizacion uuid not null, tipo_dte text not null,
      serie text, numero text not null, fecha_emision date not null,
      constraint apoyo_identidad_fk foreign key (documento_id, empresa_id, autorizacion, tipo_dte, serie, numero, fecha_emision)
        references libro_de_ventas.documentos (id, empresa_id, autorizacion_fel, tipo_dte, serie, numero, fecha_emision)
    )`);
});

afterAll(async () => {
  await bdPropietario.execute(sql`drop table if exists libro_de_ventas.apoyo_identidad_fel`);
  await cerrarBase();
});

interface Identidad {
  id: string;
  autorizacion: string;
  serie: string;
  numero: string;
  fecha: string;
}

const ligar = (i: Identidad) =>
  bdPropietario.execute(sql`
    insert into libro_de_ventas.apoyo_identidad_fel
    values (${i.id}, ${empresaA1}, ${i.autorizacion}, 'FACT', ${i.serie}, ${i.numero}, ${i.fecha})`);

async function documentoConFel(): Promise<Identidad> {
  const autorizacion = crypto.randomUUID();
  const [fila] = await insertar(
    documento({ tipoDte: 'FACT', autorizacionFel: autorizacion, serie: 'LVC', fechaEmision: '2026-03-15' }),
  );
  return { id: fila!.id, autorizacion, serie: 'LVC', numero: fila!.numero, fecha: '2026-03-15' };
}

describe('llave de identidad FEL de los documentos', () => {
  it('se puede ligar con la identidad exacta del documento', async () => {
    const identidad = await documentoConFel();

    await expect(ligar(identidad)).resolves.toBeTruthy();
  });

  it.each([
    ['otra serie', { serie: 'OTRA' }],
    ['otro número', { numero: '99999' }],
    ['otra fecha', { fecha: '2026-03-16' }],
    ['otra autorización', { autorizacion: crypto.randomUUID() }],
  ])('rechaza ligar con %s', async (_caso, cambio) => {
    const identidad = { ...(await documentoConFel()), ...cambio };

    expect(await restriccionQueViola(ligar(identidad))).toBe('apoyo_identidad_fk');
  });

  it('un documento ligado no se puede eliminar', async () => {
    const identidad = await documentoConFel();
    await ligar(identidad);

    const eliminar = bdPropietario.execute(sql`delete from libro_de_ventas.documentos where id = ${identidad.id}`);

    expect(await restriccionQueViola(eliminar)).toBe('apoyo_identidad_fk');
  });
});
