/**
 * Prueba de integración contra PostgreSQL: lo que `preparar_empresa` deja en cada empresa (funciones, caja directa y
 * numeraciones de recibos), la caja directa que no se toca y la seguridad por alcance de las cajas.
 */
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { grupoConexiones } from '../../../core/base-datos/conexion.js';
import { enTransaccionSegura } from '../../../core/compartido/pruebas/en-transaccion-segura.js';
import { cajas } from './cajas.tablas.js';
import { turnos } from './turnos.tablas.js';
import {
  armarEscenario,
  comoPropietario,
  contextoDe,
  errorDePostgres,
  HOY,
  limpiarEscenario,
  type Escenario,
} from './escenario.soporte.js';

let e: Escenario;

beforeAll(async () => {
  e = await armarEscenario('cajasprueba');
});

afterAll(async () => {
  await limpiarEscenario(e);
  await grupoConexiones.end();
});

const comoA = () => contextoDe(e, e.usuarioA);
const comoB = () => contextoDe(e, e.usuarioB);
const nombresVistosPor = async (contexto: ReturnType<typeof comoA>) =>
  (await enTransaccionSegura(contexto, (tx) => tx.select({ nombre: cajas.nombre }).from(cajas)))
    .map((c) => c.nombre)
    .sort();

describe('lo que cada empresa recibe al crearse', () => {
  it('una fila de funciones con los valores de VU-P1, una caja directa y las numeraciones de sus recibos', async () => {
    const [funciones] = await comoPropietario(
      'select caja, credito, cartera, control_de_existencias from cuentas_por_cobrar.funciones_de_empresa where empresa_id = $1',
      [e.empresaId],
    );
    const directas = await comoPropietario(
      `select nombre from cuentas_por_cobrar.cajas where empresa_id = $1 and clase = 'directa'`,
      [e.empresaId],
    );
    const recibos = await comoPropietario<{ prefijo: string; documento: string }>(
      `select prefijo, documento from cuentas_por_cobrar.numeraciones_de_control
        where empresa_id = $1 and forma_id is null order by prefijo`,
      [e.empresaId],
    );

    expect(funciones).toEqual({ caja: false, credito: true, cartera: true, control_de_existencias: true });
    expect(directas).toEqual([{ nombre: 'Venta directa' }]);
    expect(recibos).toEqual([
      { prefijo: 'RC', documento: 'recibo_de_cobro' },
      { prefijo: 'RP', documento: 'recibo_de_pago' },
    ]);
  });

  it('las funciones no aceptan un crédito sin cartera', async () => {
    const error = await errorDePostgres(
      comoPropietario('update cuentas_por_cobrar.funciones_de_empresa set cartera = false where empresa_id = $1', [
        e.empresaId,
      ]),
    );

    expect(error?.constraint).toBe('funciones_de_empresa_credito_exige_cartera');
  });
});

describe('la caja directa', () => {
  it('es una sola por empresa', async () => {
    const error = await errorDePostgres(
      comoPropietario(
        `insert into cuentas_por_cobrar.cajas (empresa_id, nombre, clase) values ($1, 'Otra directa', 'directa')`,
        [e.empresaId],
      ),
    );

    expect(error?.constraint).toBe('cajas_directa_unica');
  });

  it('no se borra ni siquiera por el dueño de la base', async () => {
    const error = await errorDePostgres(
      comoPropietario('delete from cuentas_por_cobrar.cajas where id = $1', [e.cajaDirectaId]),
    );

    expect(error?.constraint).toBe('cajas_directa_intocable');
  });

  it('no cambia de clase ni se inactiva, y una caja con turno tampoco se vuelve directa', async () => {
    const aDirecta = await errorDePostgres(
      enTransaccionSegura(comoA(), (tx) => tx.update(cajas).set({ clase: 'directa' }).where(eq(cajas.id, e.cajaId))),
    );
    const inactiva = await errorDePostgres(
      comoPropietario('update cuentas_por_cobrar.cajas set activa = false where id = $1', [e.cajaDirectaId]),
    );

    expect(aDirecta?.constraint).toBe('cajas_columnas_fijas');
    expect(inactiva?.constraint).toBe('cajas_directa_activa');
  });

  it('no admite un turno: la base impide abrirlo en la caja directa', async () => {
    const abrir = enTransaccionSegura(contextoDe(e, e.usuarioA, ['cuentas-por-cobrar.cajas']), (tx) =>
      tx
        .insert(turnos)
        .values({
          empresaId: e.empresaId,
          cajaId: e.cajaDirectaId,
          numero: 2,
          anioDeNumero: 0,
          responsableId: e.usuarioA,
          fechaDeOperacion: HOY,
          fondoInicial: '0',
        })
        .returning(),
    );

    expect((await errorDePostgres(abrir))?.constraint).toBe('turnos_caja_fk');
  });

  it('no se asigna a quien crea la empresa: solo se ve su nombre', async () => {
    const asignadas = await comoPropietario('select 1 from cuentas_por_cobrar.accesos_a_cajas where caja_id = $1', [
      e.cajaDirectaId,
    ]);

    expect(asignadas).toHaveLength(0);
    expect(await nombresVistosPor(comoB())).toEqual(['Venta directa']);
  });
});

describe('alcance de las cajas', () => {
  it('quien crea una caja queda con acceso a ella; los demás solo ven la directa', async () => {
    expect(await nombresVistosPor(comoA())).toEqual(['Caja 1', 'Venta directa']);
    expect(await nombresVistosPor(comoB())).toEqual(['Venta directa']);
  });

  it('con alcance total sobre las cajas se ven todas', async () => {
    const todas = contextoDe(e, e.usuarioB, ['cuentas-por-cobrar.cajas']);

    expect(await nombresVistosPor(todas)).toEqual(['Caja 1', 'Venta directa']);
  });

  it('el turno de una caja ajena no se ve ni se escribe', async () => {
    const verTurnos = (contexto: ReturnType<typeof comoA>) =>
      enTransaccionSegura(contexto, (tx) => tx.select().from(turnos));

    expect(await verTurnos(comoA())).toHaveLength(1);
    expect(await verTurnos(comoB())).toHaveLength(0);
  });

  it('una caja de otra empresa de la cuenta no se ve desde esta', async () => {
    const otra = { empresaId: e.otraEmpresaId, cuentaId: e.cuentaId, usuarioId: e.usuarioA };

    expect(await nombresVistosPor(otra)).toEqual(['Venta directa']);
  });
});
