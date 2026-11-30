/** Prueba de integración contra PostgreSQL: la aplicación de un cruce de saldo es del mismo cobro y cargo (§24.8-I). */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { grupoConexiones } from '../../../core/base-datos/conexion.js';
import { enTransaccionSegura } from '../../../core/compartido/pruebas/en-transaccion-segura.js';
import { aplicacionesDeCobros } from './aplicaciones.tablas.js';
import { documentoYCobro } from './cartera.soporte.js';
import { crucesDeSaldo } from './cruces-de-saldo.tablas.js';
import {
  armarEscenario,
  contextoDe,
  errorDePostgres,
  HOY,
  limpiarEscenario,
  type Escenario,
} from './escenario.soporte.js';

let e: Escenario;

beforeAll(async () => {
  e = await armarEscenario('crucesdesaldo');
});

afterAll(async () => {
  await limpiarEscenario(e);
  await grupoConexiones.end();
});

type Par = Awaited<ReturnType<typeof documentoYCobro>>;
const valoresDe = (c: Par) => ({
  empresaId: e.empresaId,
  clienteId: e.clienteId,
  cobroId: c.cobro.id,
  cargoId: c.documento.id,
  monto: '25.00',
  fecha: HOY,
});
const meter = (tabla: typeof aplicacionesDeCobros | typeof crucesDeSaldo, valores: object) =>
  enTransaccionSegura(contextoDe(e, e.usuarioA), (tx) =>
    tx
      .insert(tabla)
      .values(valores as never)
      .returning(),
  );
const constraintDe = async (operacion: Promise<unknown>) => (await errorDePostgres(operacion))?.constraint;

describe('la aplicación de un cruce de saldo', () => {
  it('no puede usar el cruce de otro cobro ni de otro cargo', async () => {
    const c = await documentoYCobro(e);
    const otro = await documentoYCobro(e);
    const cruce = { ...valoresDe(c), numero: 1, anioDeNumero: 0, motivo: 'El cliente pagó con otro recibo' };
    const [creado] = (await meter(crucesDeSaldo, cruce)) as { id: string }[];

    expect(
      await errorDePostgres(meter(aplicacionesDeCobros, { ...valoresDe(c), cruceId: creado!.id })),
    ).toBeUndefined();
    expect(await constraintDe(meter(aplicacionesDeCobros, { ...valoresDe(otro), cruceId: creado!.id }))).toBe(
      'aplicaciones_de_cobros_cruce_fk',
    );
    const cargoAjeno = { ...valoresDe(c), cargoId: otro.documento.id, cruceId: creado!.id };
    expect(await constraintDe(meter(aplicacionesDeCobros, cargoAjeno))).toBe('aplicaciones_de_cobros_cruce_fk');
  });
});
