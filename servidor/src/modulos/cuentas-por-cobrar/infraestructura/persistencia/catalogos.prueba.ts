/**
 * Prueba de integración contra PostgreSQL: formas de venta, numeraciones de control, medios, conceptos, productos,
 * combos y menús: checks, únicos, llaves y el aislamiento por empresa.
 */
import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { grupoConexiones, type Transaccion } from '../../../core/base-datos/conexion.js';
import { enTransaccionSegura } from '../../../core/compartido/pruebas/en-transaccion-segura.js';
import { conceptosDeCaja, mediosDePago } from './catalogos-de-caja.tablas.js';
import { formasDeVenta } from './formas-de-venta.tablas.js';
import { numeracionesDeControl } from './numeraciones-de-control.tablas.js';
import {
  armarEscenario,
  contextoDe,
  crearLocalidad,
  errorDePostgres,
  insertarVenta,
  limpiarEscenario,
  ventaDeControl,
  type Escenario,
} from './escenario.soporte.js';

let e: Escenario;
let localidadId: string;

beforeAll(async () => {
  e = await armarEscenario('catalogosprueba');
  localidadId = await crearLocalidad(e);
});

afterAll(async () => {
  await limpiarEscenario(e);
  await grupoConexiones.end();
});

const comoA = () => contextoDe(e, e.usuarioA);
const hacer = <R>(consulta: (tx: Transaccion) => Promise<R>) => enTransaccionSegura(comoA(), consulta);
const constraintDe = async (operacion: Promise<unknown>) => (await errorDePostgres(operacion))?.constraint;

type Forma = typeof formasDeVenta.$inferInsert;
const forma = (cambios: Partial<Forma> = {}): Forma => ({
  empresaId: e.empresaId,
  nombre: `Forma ${randomUUID()}`,
  plantilla: 'ticket_80',
  ...cambios,
});
const crearForma = (cambios: Partial<Forma> = {}) =>
  hacer((tx) => tx.insert(formasDeVenta).values(forma(cambios)).returning());

describe('formas de venta', () => {
  it('la clase sale de la configuración FEL: sin ella es de control y con ella es formal', async () => {
    const [control] = await crearForma();
    const [formal] = await crearForma({ modoFel: 'transcrito', tipoDte: 'FACT', localidadId });

    expect([control!.clase, formal!.clase]).toEqual(['control', 'formal']);
  });

  it.each([
    [
      'formal sin tipo de DTE',
      () => ({ modoFel: 'transcrito' as const, localidadId }),
      'formas_de_venta_tipo_dte_solo_formal',
    ],
    [
      'formal sin localidad',
      () => ({ modoFel: 'transcrito' as const, tipoDte: 'FACT' }),
      'formas_de_venta_localidad_solo_formal',
    ],
    [
      'con certificador sin conexión',
      () => ({ modoFel: 'certificador' as const, tipoDte: 'FACT', localidadId }),
      'formas_de_venta_conexion_con_certificador',
    ],
    ['de control con tipo de DTE', () => ({ tipoDte: 'FACT' }), 'formas_de_venta_tipo_dte_solo_formal'],
    [
      'con un título que no es de la lista',
      () => ({ tituloDelComprobante: 'Factura' }),
      'formas_de_venta_titulo_valido',
    ],
    ['con una plantilla desconocida', () => ({ plantilla: 'a4' }), 'formas_de_venta_plantilla_valida'],
    [
      'con un código de DTE derogado',
      () => ({ modoFel: 'transcrito' as const, tipoDte: 'FAPE', localidadId }),
      'formas_de_venta_tipo_dte_valido',
    ],
  ])('rechaza una forma %s', async (_caso, cambios, restriccion) => {
    expect(await constraintDe(crearForma((cambios as () => Partial<Forma>)()))).toBe(restriccion);
  });

  it('el nombre no se repite sin importar mayúsculas ni acentos, ni entre empresas distintas sí molesta', async () => {
    await crearForma({ nombre: 'Nota de Venta' });

    expect(await constraintDe(crearForma({ nombre: ' NOTA DE vénta ' }))).toBe('formas_de_venta_nombre_unico');
    await expect(
      enTransaccionSegura(contextoDe({ ...e, empresaId: e.otraEmpresaId }, e.usuarioA), (tx) =>
        tx.insert(formasDeVenta).values(forma({ empresaId: e.otraEmpresaId, nombre: 'Nota de Venta' })),
      ),
    ).resolves.toBeTruthy();
  });

  it('una forma con ventas no cambia de clase', async () => {
    const [venta] = await insertarVenta(e, ventaDeControl(e, { numero: 90, numeroImpreso: 'CV-000090' }));
    const volverlaFormal = hacer((tx) =>
      tx
        .update(formasDeVenta)
        .set({ modoFel: 'transcrito', tipoDte: 'FACT', localidadId })
        .where(eq(formasDeVenta.id, e.formaId)),
    );

    expect(venta).toBeTruthy();
    expect((await errorDePostgres(volverlaFormal))?.code).toBe('23503');
  });
});

describe('numeraciones de control', () => {
  type Numeracion = typeof numeracionesDeControl.$inferInsert;
  const numeracion = (cambios: Partial<Numeracion> = {}): Numeracion => ({
    empresaId: e.empresaId,
    nombre: `Numeración ${randomUUID()}`,
    documento: 'venta',
    formaId: e.formaId,
    claseDeForma: 'control',
    prefijo: randomUUID().slice(0, 5).toUpperCase().replaceAll('-', 'A'),
    ...cambios,
  });
  const crear = (cambios: Partial<Numeracion> = {}) =>
    hacer((tx) => tx.insert(numeracionesDeControl).values(numeracion(cambios)).returning());

  it.each([
    ['con un prefijo de una sola letra', { prefijo: 'A' }, 'numeraciones_de_control_prefijo_valido'],
    ['con un prefijo de más de seis', { prefijo: 'ABCDEFG' }, 'numeraciones_de_control_prefijo_valido'],
    ['con guion en el prefijo', { prefijo: 'C-V' }, 'numeraciones_de_control_prefijo_valido'],
    ['con minúsculas en el prefijo', { prefijo: 'cv' }, 'numeraciones_de_control_prefijo_valido'],
    ['de venta sin forma', { formaId: null, claseDeForma: null }, 'numeraciones_de_control_forma_solo_en_ventas'],
    ['de recibo con forma', { documento: 'recibo_de_pago' as const }, 'numeraciones_de_control_forma_solo_en_ventas'],
    [
      'de una forma que se dice formal',
      { claseDeForma: 'formal' as never },
      'numeraciones_de_control_clase_de_forma_control',
    ],
    [
      'con el prefijo de otra, aunque esté inactiva',
      { prefijo: 'CV', activa: false },
      'numeraciones_de_control_prefijo_unico',
    ],
  ])('rechaza una numeración %s', async (_caso, cambios, restriccion) => {
    expect(await constraintDe(crear(cambios as Partial<Numeracion>))).toBe(restriccion);
  });

  it('una sola activa por forma y caja, también cuando la caja es nula; con otra caja o inactiva sí caben', async () => {
    expect(await constraintDe(crear())).toBe('numeraciones_una_activa');
    expect(await constraintDe(crear({ cajaId: e.cajaId }))).toBeUndefined();
    expect(await constraintDe(crear({ cajaId: e.cajaId }))).toBe('numeraciones_una_activa');
    expect(await constraintDe(crear({ activa: false }))).toBeUndefined();
  });

  it('una venta no toma la numeración de otra forma', async () => {
    const [otraForma] = await crearForma();
    const [ajena] = await crear({ formaId: otraForma!.id });

    const venta = insertarVenta(
      e,
      ventaDeControl(e, { numeracionId: ajena!.id, numero: 91, numeroImpreso: 'XX-000091' }),
    );

    expect(await constraintDe(venta)).toBe('ventas_numeracion_fk');
  });

  it('la forma de control con numeración no se borra: la llave lo impide', async () => {
    const [propia] = await crearForma();
    await crear({ formaId: propia!.id });
    const borrar = hacer((tx) => tx.delete(formasDeVenta).where(eq(formasDeVenta.id, propia!.id)));

    expect(await constraintDe(borrar)).toBe('numeraciones_de_control_forma_fk');
  });
});

describe('medios y conceptos de caja', () => {
  it('el medio de sistema es uno por clave y el nombre no se repite', async () => {
    const medio = (cambios: Partial<typeof mediosDePago.$inferInsert>) =>
      hacer((tx) => tx.insert(mediosDePago).values({ empresaId: e.empresaId, nombre: 'Cash', ...cambios }));

    expect(await constraintDe(medio({ claveDeSistema: 'efectivo' }))).toBe('medios_de_pago_clave_unica');
    expect(await constraintDe(medio({ nombre: 'EFECTIVO' }))).toBe('medios_de_pago_nombre_unico');
    expect(await constraintDe(medio({ nombre: 'Oro', claveDeSistema: 'oro' as never }))).toBe(
      'medios_de_pago_clave_valida',
    );
  });

  it('un concepto es de ingreso o de gasto', async () => {
    const raro = hacer((tx) =>
      tx.insert(conceptosDeCaja).values({ empresaId: e.empresaId, nombre: 'Raro', tipo: 'otro' as never }),
    );

    expect(await constraintDe(raro)).toBe('conceptos_de_caja_tipo_valido');
  });
});
