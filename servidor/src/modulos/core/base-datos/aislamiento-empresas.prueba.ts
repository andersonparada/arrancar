/**
 * Prueba de integración contra PostgreSQL (base `arrancar_pruebas`): comprueba que
 * las políticas RLS impiden leer o escribir datos de otra empresa, aunque la
 * consulta no filtre por empresa. Usa `core.correlativos`, que tiene la misma
 * política que tendrán todas las tablas de negocio.
 */
import { eq } from 'drizzle-orm';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { configuracion } from '../../../configuracion.js';
import { definicionesModulos } from '../../indice.js';
import { correlativos } from '../compartido/infraestructura/persistencia/correlativos.tablas.js';
import { cuentas } from '../cuentas/infraestructura/persistencia/cuentas.tablas.js';
import { empresas } from '../cuentas/infraestructura/persistencia/empresas.tablas.js';
import { usuarios } from '../identidad/infraestructura/persistencia/usuarios.tablas.js';
import { bd, grupoConexiones } from './conexion.js';
import { enTransaccionSegura } from '../compartido/pruebas/en-transaccion-segura.js';
import { migrarModulos } from './migrador.js';
import { bdPropietario } from './sembrado-de-prueba.soporte.js';
import { vaciarTablas } from './vaciar-tablas.soporte.js';

let usuarioId: string;
let cuentaId: string;
let empresaA: string;
let empresaB: string;

async function vaciarComoPropietario(): Promise<void> {
  const conexion = new pg.Client({ connectionString: configuracion.DATABASE_URL_PROPIETARIO });
  await conexion.connect();
  await vaciarTablas(conexion, ['core.cuentas', 'core.usuarios']);
  await conexion.end();
}

const insertarCorrelativo = (empresaDeLaFila: string, clave: string) => ({ empresaId: empresaDeLaFila, clave });

beforeAll(async () => {
  await migrarModulos(configuracion.DATABASE_URL_PROPIETARIO!, definicionesModulos);
  await vaciarComoPropietario();

  const [cuenta] = await bd.insert(cuentas).values({ nombre: 'Cuenta de prueba' }).returning();
  const [usuario] = await bd
    .insert(usuarios)
    .values({ usuario: 'prueba', nombres: 'Prueba', hashContrasena: 'x' })
    .returning();
  const [a, b] = await bdPropietario
    .insert(empresas)
    .values([
      { cuentaId: cuenta!.id, nombre: 'Empresa A' },
      { cuentaId: cuenta!.id, nombre: 'Empresa B' },
    ])
    .returning();
  usuarioId = usuario!.id;
  cuentaId = cuenta!.id;
  empresaA = a!.id;
  empresaB = b!.id;

  await enTransaccionSegura({ empresaId: empresaA, cuentaId, usuarioId }, (tx) =>
    tx.insert(correlativos).values(insertarCorrelativo(empresaA, 'dato.de.a')),
  );
  await enTransaccionSegura({ empresaId: empresaB, cuentaId, usuarioId }, (tx) =>
    tx.insert(correlativos).values(insertarCorrelativo(empresaB, 'dato.de.b')),
  );
});

afterAll(async () => {
  await grupoConexiones.end();
});

describe('aislamiento entre empresas (RLS)', () => {
  it('cada empresa solo ve sus propias filas, aunque la consulta no filtre', async () => {
    const vistasPorA = await enTransaccionSegura({ empresaId: empresaA, cuentaId, usuarioId }, (tx) =>
      tx.select({ clave: correlativos.clave }).from(correlativos),
    );
    expect(vistasPorA).toEqual([{ clave: 'dato.de.a' }]);
  });

  it('sin empresa en la transacción no se ve ninguna fila', async () => {
    expect(await bd.select().from(correlativos)).toEqual([]);
  });

  it('no permite insertar filas a nombre de otra empresa', async () => {
    await expect(
      enTransaccionSegura({ empresaId: empresaA, cuentaId, usuarioId }, (tx) =>
        tx.insert(correlativos).values(insertarCorrelativo(empresaB, 'intruso')),
      ),
    ).rejects.toThrow();
  });

  it('no permite modificar filas de otra empresa (y borrar no se permite a nadie)', async () => {
    const actualizadas = await enTransaccionSegura({ empresaId: empresaA, cuentaId, usuarioId }, (tx) =>
      tx.update(correlativos).set({ siguiente: 50 }).where(eq(correlativos.clave, 'dato.de.b')).returning(),
    );
    expect(actualizadas).toEqual([]);
  });
});
