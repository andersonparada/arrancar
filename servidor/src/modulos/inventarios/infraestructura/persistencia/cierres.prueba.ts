/**
 * Prueba de integración contra PostgreSQL (base de pruebas): el repositorio de cierres entrega el nombre de quien
 * cerró y de quien reabrió el mes, no solo su id.
 */
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { configuracion } from '../../../../configuracion.js';
import { bd, grupoConexiones } from '../../../core/base-datos/conexion.js';
import { migrarModulos } from '../../../core/base-datos/migrador.js';
import { bdPropietario } from '../../../core/base-datos/sembrado-de-prueba.soporte.js';
import type { ContextoEmpresa } from '../../../core/compartido/aplicacion/contexto-empresa.js';
import { enTransaccionSegura } from '../../../core/compartido/pruebas/en-transaccion-segura.js';
import { cuentas } from '../../../core/cuentas/infraestructura/persistencia/cuentas.tablas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { usuarios } from '../../../core/identidad/infraestructura/persistencia/usuarios.tablas.js';
import { definicionesModulos } from '../../../indice.js';
import { cierres } from './cierres.tablas.js';
import { RepositorioDeCierresDrizzle } from './repositorio-de-cierres.drizzle.js';

async function comoPropietario(consulta: string): Promise<void> {
  const conexion = new pg.Client({ connectionString: configuracion.DATABASE_URL_PROPIETARIO });
  await conexion.connect();
  try {
    await conexion.query(consulta);
  } finally {
    await conexion.end();
  }
}

let contexto: ContextoEmpresa;
let ana: string;
let luis: string;
const repositorio = new RepositorioDeCierresDrizzle();

beforeAll(async () => {
  await migrarModulos(configuracion.DATABASE_URL_PROPIETARIO!, definicionesModulos);
  await comoPropietario('truncate core.cuentas, core.usuarios cascade');
  const [cuenta] = await bd.insert(cuentas).values({ nombre: 'Cuenta A' }).returning();
  const personas = await bd
    .insert(usuarios)
    .values([
      { usuario: 'cierreana', nombres: 'Ana', apellidos: 'López', hashContrasena: 'x' },
      { usuario: 'cierreluis', nombres: 'Luis', hashContrasena: 'x' },
    ])
    .returning();
  [ana, luis] = personas.map((p) => p.id) as [string, string];
  const [empresa] = await bdPropietario
    .insert(empresas)
    .values({ cuentaId: cuenta!.id, nombre: 'Empresa A1' })
    .returning();
  contexto = { empresaId: empresa!.id, cuentaId: cuenta!.id, usuarioId: ana };
  await enTransaccionSegura(contexto, (tx) =>
    tx.insert(cierres).values([
      {
        empresaId: empresa!.id,
        periodo: '2026-02-01',
        estado: 'cerrado',
        cerradoEn: new Date(),
        cerradoPor: ana,
        metodo: 'peps',
        valorTotal: '0',
        articulosConExistencia: 0,
      },
      {
        empresaId: empresa!.id,
        periodo: '2026-01-01',
        estado: 'reabierto',
        cerradoEn: new Date(),
        cerradoPor: ana,
        reabiertoEn: new Date(),
        reabiertoPor: luis,
        motivoDeReapertura: 'Error',
        metodo: 'peps',
        valorTotal: '0',
        articulosConExistencia: 0,
      },
    ]),
  );
});

afterAll(async () => {
  await grupoConexiones.end();
});

describe('cierres con el nombre de quien los hizo', () => {
  it('la lista trae el nombre de quien cerró y de quien reabrió, además de su id', async () => {
    const lista = await enTransaccionSegura(contexto, () => repositorio.listar());

    expect(lista.map((c) => [c.periodo, c.cerradoPorNombre, c.reabiertoPorNombre])).toEqual([
      ['2026-02-01', 'Ana López', null],
      ['2026-01-01', 'Ana López', 'Luis'],
    ]);
    expect(lista[1]!.reabiertoPor).toBe(luis);
  });

  it('buscar un mes trae los mismos nombres', async () => {
    const mes = await enTransaccionSegura(contexto, () => repositorio.buscar('2026-01-01'));

    expect(mes?.cerradoPorNombre).toBe('Ana López');
    expect(mes?.reabiertoPorNombre).toBe('Luis');
  });
});
