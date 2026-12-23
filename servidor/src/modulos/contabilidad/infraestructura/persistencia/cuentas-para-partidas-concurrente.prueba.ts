/**
 * Prueba de integración: las cuentas de las líneas de una partida se leen con `for share`, así que quien las cambia
 * (`for no key update`, como `ActualizarCuenta`) espera a que la partida confirme.
 */
import pg from 'pg';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { configuracion } from '../../../../configuracion.js';
import { bd, grupoConexiones } from '../../../core/base-datos/conexion.js';
import { migrarModulos } from '../../../core/base-datos/migrador.js';
import { bdPropietario } from '../../../core/base-datos/sembrado-de-prueba.soporte.js';
import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import { enTransaccionSegura } from '../../../core/compartido/pruebas/en-transaccion-segura.js';
import { cuentas as cuentasDeSuscriptor } from '../../../core/cuentas/infraestructura/persistencia/cuentas.tablas.js';
import { empresas } from '../../../core/cuentas/infraestructura/persistencia/empresas.tablas.js';
import { usuarios } from '../../../core/identidad/infraestructura/persistencia/usuarios.tablas.js';
import { definicionesModulos } from '../../../indice.js';
import { cuentas } from './cuentas.tablas.js';
import { CuentasParaPartidasDrizzle } from './cuentas-para-partidas.drizzle.js';
import { vaciarTablas } from '../../../core/base-datos/vaciar-tablas.soporte.js';

let operador: Operador;
let cuentaId: string;

const espera = (milisegundos: number) => new Promise((resolver) => setTimeout(resolver, milisegundos));

beforeAll(async () => {
  await migrarModulos(configuracion.DATABASE_URL_PROPIETARIO!, definicionesModulos);
  const propietario = new pg.Client({ connectionString: configuracion.DATABASE_URL_PROPIETARIO });
  await propietario.connect();
  await vaciarTablas(propietario, ['core.cuentas', 'core.usuarios']);
  await propietario.end();
  const [suscriptor] = await bd.insert(cuentasDeSuscriptor).values({ nombre: 'Cuenta P' }).returning();
  const [usuario] = await bd
    .insert(usuarios)
    .values({ usuario: 'partidacuentas', nombres: 'Partida', hashContrasena: 'x' })
    .returning();
  const [empresa] = await bdPropietario
    .insert(empresas)
    .values({ cuentaId: suscriptor!.id, nombre: 'Empresa P' })
    .returning();
  operador = { empresaId: empresa!.id, cuentaId: suscriptor!.id, usuarioId: usuario!.id, esSuperacceso: false };
  const [fila] = await enTransaccionSegura(operador, (tx) =>
    tx
      .insert(cuentas)
      .values({
        empresaId: empresa!.id,
        codigo: '1',
        nombre: 'Caja',
        nivel: 1,
        naturaleza: 'deudora',
        tipo: 'balance',
        esDeDetalle: true,
        rubro: 'efectivo',
        claseDeFlujo: 'efectivo',
      })
      .returning(),
  );
  cuentaId = fila!.id;
});

afterAll(async () => {
  await grupoConexiones.end();
});

describe('CuentasParaPartidasDrizzle.buscarVarias', () => {
  it('toma las cuentas compartidas: quien las cambia espera a que la partida confirme', async () => {
    let soltar!: () => void;
    const puerta = new Promise<void>((resolver) => (soltar = resolver));
    const partida = enTransaccionSegura(operador, async () => {
      await new CuentasParaPartidasDrizzle().buscarVarias([cuentaId]);
      await puerta;
    });
    await espera(300);
    let terminado = false;
    const cambio = enTransaccionSegura(operador, async (tx) => {
      await tx.select().from(cuentas).where(eq(cuentas.id, cuentaId)).for('no key update');
    }).finally(() => (terminado = true));
    await espera(500);
    expect(terminado).toBe(false);
    soltar();
    await partida;
    await cambio;

    expect(terminado).toBe(true);
  });
});
