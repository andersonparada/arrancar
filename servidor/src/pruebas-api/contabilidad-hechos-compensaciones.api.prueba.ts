/**
 * COMP-2: la partida de una compensación es Proveedores contra Clientes. Con el ejemplo del contador (venta de Q16,800.00
 * a quien retiene Q1,170.00, compra de Q11,830.00 y cobro de Q3,800.00) las dos cuentas quedan en cero y cuadran con sus
 * auxiliares después de compensar y después de anular.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { crearCuentaDeDetalle, partidasDelOrigen, saldoDeLaCuenta } from './soporte/contabilidad-de-modulos.js';
import { iniciarContabilidadDeVentas } from './soporte/contabilidad-de-ventas.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { HOY } from './soporte/escenario-de-documentos.js';
import { enlazar } from './soporte/escenario-de-hechos-de-inventarios.js';
import { RUTA_DE_CARTERA } from './soporte/escenario-de-cobros.js';
import {
  EscenarioDeCompensaciones,
  exito,
  publicarPermisosDeCompensar,
} from './soporte/escenario-de-compensaciones.js';
import { hacerAgenteElCliente, RUTA_RETENCIONES } from './soporte/escenario-de-retenciones-de-venta.js';

const entorno = usarEntornoApi();
let e: EscenarioDeCompensaciones;
let ids: Record<'clientes' | 'proveedores', string>;

afterAll(() => publicarPermisosDeCompensar(false));

beforeAll(async () => {
  publicarPermisosDeCompensar();
  e = await EscenarioDeCompensaciones.preparar(entorno, 'compensarcontable', ['contabilidad']);
  const { cuenta } = e.cobros.escenario;
  ids = await iniciarContabilidadDeVentas(cuenta, [
    ['clientes', null],
    ['proveedores', null],
    ['anticipos_de_clientes', null],
    ['ingresos_por_ventas', null],
    ['iva_debito_fiscal', null],
    ['iva_retenido_por_acreditar', null],
    ['cuenta_bancaria', e.cobros.cuentaBancariaId],
  ]);
  for (const [indice, rol] of (['iva_credito_fiscal', 'gasto_por_concepto'] as const).entries()) {
    const cuentaId = await crearCuentaDeDetalle(e.propietario, { codigo: `1.${8 + indice}`, nombre: rol });
    expect((await enlazar(e.propietario, rol, { cuentaId })).estado).toBe(200);
  }
});

const saldos = async () => [await saldoDeLaCuenta(ids.clientes), await saldoDeLaCuenta(ids.proveedores)];

/** Lo que las cuadraturas de hoy dicen de Clientes y de Proveedores; vacío si cuadran. */
async function diferencias(): Promise<unknown[]> {
  const cuadraturas = exito(await e.propietario.get(`/api/contabilidad/reportes/cuadraturas?corte=${HOY}`));
  const deEllas = ({ cuenta }: { cuenta: string }) => /clientes$|proveedores$/.test(cuenta);
  // Clientes, Anticipos de clientes y Proveedores se comparan: sin eso, «sin diferencias» no diría nada.
  expect((cuadraturas.comparadas as { cuenta: string }[]).filter(deEllas)).toHaveLength(3);
  return (cuadraturas.diferencias as { cuenta: string }[]).filter(deEllas);
}

describe('el ejemplo 16,800 / 1,170 / 11,830 / 3,800', () => {
  it('la partida es Proveedores contra Clientes y anularla la reversa', async () => {
    await hacerAgenteElCliente(e.cobros.escenario, { agenteDeRetencionIva: 'ninguno' });
    const factura = await e.cobros.facturar('16800.00');
    const porPagar = await e.porPagar('11830.00');
    // Un exportador de productos agropecuarios retiene el 65 % del IVA; aquí el cliente la informa.
    const informada = await e.propietario.post(RUTA_RETENCIONES, {
      documentoId: factura.libro,
      regla: 'iva_exportador_agropecuario',
      base: '15000.00',
      monto: '1170.00',
    });
    const retencionId = exito(informada, 201).resultado.id as string;
    exito(await e.cobros.cobrar({ forma: 'solo_retenciones', retenciones: [{ retencionId }] }), 201);
    expect(await saldos()).toEqual([1_563_000, -1_183_000]);

    const hecha = exito(await e.compensar(e.cuerpo([[factura.id, '11830.00']], [[porPagar, '11830.00']])), 201);
    expect(await saldos()).toEqual([380_000, 0]);
    expect(await diferencias()).toEqual([]);
    expect(await partidasDelOrigen('cuentas-por-cobrar.compensaciones', hecha.id)).toBe(1);

    const cobro = await e.cobros.cobrar({
      ...{ forma: 'deposito', medio: 'transferencia', monto: '3800.00', referencia: 'D-1' },
      cuentaBancariaId: e.cobros.cuentaBancariaId,
      aplicaciones: [{ cargoId: factura.id, monto: '3800.00' }],
    });
    exito(cobro, 201);
    expect(await saldos()).toEqual([0, 0]);
    expect(await diferencias()).toEqual([]);

    exito(await e.anular(hecha.id));
    expect(await saldos()).toEqual([1_183_000, -1_183_000]);
    expect(await diferencias()).toEqual([]);
    exito(await e.propietario.post(`${RUTA_DE_CARTERA}/cobros/${cobro.cuerpo.id}/anular`, { motivo: 'Fin' }));
    expect(await saldos()).toEqual([1_563_000, -1_183_000]);
  });
});
