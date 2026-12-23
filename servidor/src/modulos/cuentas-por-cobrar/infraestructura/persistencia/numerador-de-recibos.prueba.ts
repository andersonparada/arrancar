/**
 * Prueba de integración contra PostgreSQL: con qué numeración sale cada recibo (§25.4). La de la caja gana sobre la
 * general y cada clase de recibo usa la suya.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { grupoConexiones } from '../../../core/base-datos/conexion.js';
import { CorrelativosPostgres } from '../../../core/compartido/infraestructura/correlativos-postgres.js';
import { enTransaccionSegura } from '../../../core/compartido/pruebas/en-transaccion-segura.js';
import type { ClaseDeRecibo } from '../../dominio/cobros/clases-de-recibo.js';
import { armarEscenario, contextoDe, HOY, limpiarEscenario, type Escenario } from './escenario.soporte.js';
import { NumeradorDeRecibosDrizzle } from './numerador-de-recibos.drizzle.js';
import { numeracionesDeControl } from './numeraciones-de-control.tablas.js';

let e: Escenario;

beforeAll(async () => {
  e = await armarEscenario('numeradorderecibos');
  await enTransaccionSegura(contextoDe(e, e.usuarioA, ['cuentas-por-cobrar.cajas']), (tx) =>
    tx.insert(numeracionesDeControl).values({
      empresaId: e.empresaId,
      nombre: 'Recibos de pago de la caja',
      documento: 'recibo_de_pago',
      cajaId: e.cajaId,
      prefijo: 'CAJA',
    }),
  );
});

afterAll(async () => {
  await limpiarEscenario(e);
  await grupoConexiones.end();
});

const siguiente = (clase: ClaseDeRecibo, cajaId: string | null) =>
  enTransaccionSegura(contextoDe(e, e.usuarioA), async () => {
    const numerador = new NumeradorDeRecibosDrizzle(new CorrelativosPostgres({ aplica: async () => false }));
    const operador = { ...contextoDe(e, e.usuarioA), esSuperacceso: false };
    return (await numerador.siguiente(operador, { fecha: HOY, clase, cajaId })).numeroImpreso;
  });

describe('numeración de los recibos', () => {
  it('la de la caja gana sobre la general y cada clase usa la suya', async () => {
    const deLaCaja = await siguiente('pago_de_control', e.cajaId);
    expect(deLaCaja).toBe('CAJA-000001');
    expect(await siguiente('pago_de_control', e.cajaId)).toBe('CAJA-000002');
    const general = await siguiente('pago_de_control', null);
    const deCobro = await siguiente('cobro', e.cajaId);
    expect(general).toMatch(/-000001$/);
    expect(deCobro).toMatch(/-000001$/);
    expect(new Set([general, deCobro].map((numero) => numero!.split('-')[0])).size).toBe(2);
  });
});
