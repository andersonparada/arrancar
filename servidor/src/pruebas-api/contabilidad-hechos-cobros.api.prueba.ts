/**
 * VCJ-12 corta: lo cobrado entra contra Clientes o Anticipos, con las retenciones por acreditar; la nota de Bancos que
 * el cobro liga no carga el banco otra vez y anular el recibo deja todo como estaba.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { saldoDeLaCuenta } from './soporte/contabilidad-de-modulos.js';
import { iniciarContabilidadDeVentas } from './soporte/contabilidad-de-ventas.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { RUTA_DE_HECHOS } from './soporte/escenario-de-hechos-api.js';
import { EscenarioDeCobrosApi, RUTA_DE_CARTERA } from './soporte/escenario-de-cobros.js';

const entorno = usarEntornoApi();
let e: EscenarioDeCobrosApi;
type Nombre = 'banco' | 'clientes' | 'anticipos' | 'retenciones' | 'concepto';
let ids: Record<Nombre, string>;

const saldos = async (...nombres: Nombre[]) => {
  const leidos: number[] = [];
  for (const nombre of nombres) leidos.push(await saldoDeLaCuenta(ids[nombre]));
  return leidos;
};

async function cambios(nombres: Nombre[], trabajo: () => Promise<unknown>): Promise<number[]> {
  const antes = await saldos(...nombres);
  await trabajo();
  return (await saldos(...nombres)).map((saldo, indice) => saldo - antes[indice]!);
}

async function cobrado(cuerpo: Record<string, unknown>): Promise<string> {
  const cobro = await e.cobrar(cuerpo);
  expect(cobro.estado, JSON.stringify(cobro.cuerpo)).toBe(201);
  return cobro.cuerpo.id as string;
}

beforeAll(async () => {
  e = await EscenarioDeCobrosApi.preparar(entorno, 'cobroscontables', ['contabilidad']);
  const cuentas = await iniciarContabilidadDeVentas(e.escenario.cuenta, [
    ['cuenta_bancaria', e.cuentaBancariaId],
    ['clientes', null],
    ['anticipos_de_clientes', null],
    ['iva_retenido_por_acreditar', null],
    ['concepto_bancario', null],
  ]);
  ids = {
    banco: cuentas.cuenta_bancaria,
    clientes: cuentas.clientes,
    anticipos: cuentas.anticipos_de_clientes,
    retenciones: cuentas.iva_retenido_por_acreditar,
    concepto: cuentas.concepto_bancario,
  };
});

describe('los cobros en la contabilidad', () => {
  it('el depósito con retención sube el banco y la retención y baja Clientes; anularlo lo devuelve', async () => {
    const factura = await e.facturar('1000.00');
    let cobroId = '';

    const alCobrar = await cambios(['banco', 'retenciones', 'clientes'], async () => {
      cobroId = await cobrado({
        ...{ forma: 'deposito', medio: 'transferencia', monto: '900.00', cuentaBancariaId: e.cuentaBancariaId },
        aplicaciones: [{ cargoId: factura.id, monto: '900.00' }],
        retencionesNuevas: [{ cargoId: factura.id, regla: 'iva_otro_agente', base: '892.86', monto: '100.00' }],
      });
    });
    const alAnular = await cambios(['banco', 'retenciones', 'clientes'], async () => {
      const anulado = await e.propietario.post(`${RUTA_DE_CARTERA}/cobros/${cobroId}/anular`, { motivo: 'Error' });
      expect(anulado.estado, JSON.stringify(anulado.cuerpo)).toBe(200);
    });

    expect(alCobrar).toEqual([90_000, 10_000, -100_000]);
    expect(alAnular).toEqual([-90_000, -10_000, 100_000]);
  });

  it('el anticipo queda en Anticipos y al aplicarlo pasa a Clientes, una sola vez aunque se reprocese', async () => {
    let cobroId = '';
    const alCobrar = await cambios(['banco', 'anticipos', 'clientes'], async () => {
      cobroId = await cobrado({
        ...{ forma: 'deposito', medio: 'transferencia', monto: '300.00', cuentaBancariaId: e.cuentaBancariaId },
        ...{ aplicaciones: [], anticipo: { naturaleza: 'bien' }, claseDelSaldoAFavor: 'cobro' },
      });
    });
    const factura = await e.facturar('300.00');

    const alAplicar = await cambios(['banco', 'anticipos', 'clientes'], async () => {
      const aplicado = await e.propietario.post(`${RUTA_DE_CARTERA}/cobros/${cobroId}/aplicar`, {
        aplicaciones: [{ cargoId: factura.id, monto: '300.00' }],
      });
      expect(aplicado.estado, JSON.stringify(aplicado.cuerpo)).toBeLessThan(300);
      await e.propietario.post(`${RUTA_DE_HECHOS}/reprocesar`, {});
    });

    expect(alCobrar).toEqual([30_000, -30_000, 0]);
    expect(alAplicar).toEqual([0, 30_000, -30_000]);
  });

  it('la nota de Bancos que se liga no duplica el banco', async () => {
    const factura = await e.facturar('1000.00');

    const cambio = await cambios(['banco', 'clientes', 'concepto'], async () => {
      const movimientoId = await e.notaMarcada('1000.00');
      await cobrado({
        ...{ forma: 'nota_ligada', medio: 'transferencia', movimientoId },
        aplicaciones: [{ cargoId: factura.id, monto: '1000.00' }],
      });
    });

    expect(cambio).toEqual([100_000, -100_000, 0]);
  });
});
