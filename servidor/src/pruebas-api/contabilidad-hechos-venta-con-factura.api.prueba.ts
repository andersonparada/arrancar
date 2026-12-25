/**
 * VCJ-12 corta: la venta con factura deja un solo ingreso (el del Libro de ventas), lo cobrado de contado deja Clientes
 * en cero y anularla deja la partida contraria.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import { saldoDeLaCuenta } from './soporte/contabilidad-de-modulos.js';
import { iniciarContabilidadDeVentas } from './soporte/contabilidad-de-ventas.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { RUTA_DE_HECHOS } from './soporte/escenario-de-hechos-api.js';
import {
  anularConFactura,
  conFactura,
  prepararConFactura,
  REGISTRAR_CON_FACTURA,
  type EscenarioConFactura,
} from './ventas-con-factura.soporte.js';

const entorno = usarEntornoApi();
let e: EscenarioConFactura;
type Rol = 'clientes' | 'ingresos_por_ventas' | 'iva_debito_fiscal' | 'valores_por_depositar' | 'caja_de_ventas';
let cuentas: Record<Rol, string>;

const saldos = async () => {
  const leidos = {} as Record<Rol, number>;
  for (const rol of Object.keys(cuentas) as Rol[]) leidos[rol] = await saldoDeLaCuenta(cuentas[rol]);
  return { ...leidos, dinero: leidos.valores_por_depositar + leidos.caja_de_ventas };
};

beforeAll(async () => {
  e = await prepararConFactura(entorno, 'facturacontable', ['contabilidad']);
  cuentas = await iniciarContabilidadDeVentas<Rol>(e.cuenta, [
    ['clientes', null],
    ['ingresos_por_ventas', null],
    ['iva_debito_fiscal', null],
    ['valores_por_depositar', null],
    ['caja_de_ventas', null],
  ]);
});

describe('la venta con factura en la contabilidad', () => {
  it('de contado: un solo ingreso y Clientes en cero; anularla deja todo como estaba', async () => {
    const venta = await e.dueno.post(
      REGISTRAR_CON_FACTURA,
      conFactura(e, { condicion: 'contado', pagos: [{ medioId: e.medios.efectivo, monto: '11200.00' }] }),
    );
    expect(venta.estado, JSON.stringify(venta.cuerpo)).toBe(201);
    await e.cuenta.propietario.post(`${RUTA_DE_HECHOS}/reprocesar`, {});

    expect(await saldos()).toMatchObject({
      ...{ clientes: 0, ingresos_por_ventas: -1_000_000, iva_debito_fiscal: -120_000, dinero: 1_120_000 },
    });

    const anulada = await anularConFactura(e, venta.cuerpo, { causa: 'error_de_captura' });
    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);

    expect(await saldos()).toMatchObject({ clientes: 0, ingresos_por_ventas: 0, iva_debito_fiscal: 0, dinero: 0 });
  });
});
