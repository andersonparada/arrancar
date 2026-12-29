/** COMP-1, restos de la revisión: compensar con retenciones, por pagar y por cobrar. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { configurarEmpresa } from './soporte/escenario-de-documentos.js';
import {
  EscenarioDeCompensaciones,
  exito,
  publicarPermisosDeCompensar,
} from './soporte/escenario-de-compensaciones.js';
import { hacerAgenteElCliente, RUTA_RETENCIONES } from './soporte/escenario-de-retenciones-de-venta.js';

const entorno = usarEntornoApi();
let e: EscenarioDeCompensaciones;

afterAll(() => publicarPermisosDeCompensar(false));

beforeAll(async () => {
  publicarPermisosDeCompensar();
  e = await EscenarioDeCompensaciones.preparar(entorno, 'compensarretenciones');
});

const cuerpoDe = (cobrar: string, pagar: string, monto: string) => e.cuerpo([[cobrar, monto]], [[pagar, monto]]);

describe('retenciones por pagar', () => {
  it('el pago la da por descontada una sola vez y anular la libera', async () => {
    const agente = await EscenarioDeCompensaciones.preparar(entorno, 'compensaragente');
    await configurarEmpresa(agente.cobros.escenario.cuenta, {
      agenteDeRetencionIva: 'contribuyente_especial',
      esAgenteDeRetencionIsr: true,
    });
    const [cobrar, pagar] = [await agente.porCobrar('5600.00'), await agente.porPagar('5600.00')];
    const neto = await agente.saldoPorPagar(pagar);
    expect(Number(neto)).toBeLessThan(5600);
    const descontado = async () =>
      (
        await comoPropietario<{ total: string }>(
          `select coalesce(sum(retencion_descontada), 0)::text as total
             from cuentas_por_pagar.aplicaciones_de_pagos where cargo_id = $1 and vigente`,
          [pagar],
        )
      )[0]!.total;
    const primera = exito(await agente.compensar(agente.cuerpo([[cobrar, '100.00']], [[pagar, '100.00']])), 201);
    const segunda = exito(await agente.compensar(agente.cuerpo([[cobrar, '100.00']], [[pagar, '100.00']])), 201);
    expect(Number(primera.porPagar[0].retencion)).toBeGreaterThan(0);
    expect(segunda.porPagar[0].retencion).toBe('0.00');
    expect(await descontado()).toBe(primera.porPagar[0].retencion);
    exito(await agente.anular(segunda.id));
    exito(await agente.anular(primera.id));
    expect(Number(await descontado())).toBe(0);
    expect(await agente.saldoPorPagar(pagar)).toBe(neto);
  });
});

describe('retenciones por cobrar', () => {
  it('la informada sin descontar rebaja el tope y ya no se pregunta por ella', async () => {
    const { escenario } = e.cobros;
    await hacerAgenteElCliente(escenario, { agenteDeRetencionIva: 'otro', retieneIsr: true });
    const factura = await e.cobros.facturar('1120.00', { retencionEsperada: undefined });
    exito(
      await e.propietario.post(RUTA_RETENCIONES, {
        documentoId: factura.libro,
        regla: 'isr_opcional_simplificado',
        base: '1000.00',
        monto: '50.00',
      }),
      201,
    );
    const pagar = await e.porPagar();
    const todo = await e.compensar(cuerpoDe(factura.id, pagar, '1120.00'));
    expect(todo.cuerpo.error?.codigo, JSON.stringify(todo.cuerpo)).toBe('falta_descontar_una_retencion');
    exito(await e.compensar(cuerpoDe(factura.id, pagar, '1070.00')), 201);
    expect(await e.saldoPorCobrar(factura.id)).toBe('50.00');
    await hacerAgenteElCliente(escenario, { agenteDeRetencionIva: 'ninguno' });
  });
});
