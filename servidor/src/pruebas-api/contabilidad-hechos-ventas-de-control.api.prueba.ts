/**
 * VCJ-12 corta: la venta sin factura es un ingreso con su costo cuando se entrega, lo vendido antes de tener la regla o
 * la contabilidad entra una sola vez al volver a procesar, y anularla deja la partida contraria.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import {
  anular,
  articuloALaVenta,
  prepararDescarga,
  vender,
  type EscenarioConDescarga,
} from './ventas-con-descarga.soporte.js';
import { crearCuentaDeDetalle, fijarElInicioDeLaEmpresa, saldoDeLaCuenta } from './soporte/contabilidad-de-modulos.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { HOY } from './soporte/escenario-de-documentos.js';
import { enlazar, prepararCuentas } from './soporte/escenario-de-hechos-de-inventarios.js';
import { RUTA_DE_HECHOS } from './soporte/escenario-de-hechos-api.js';

const entorno = usarEntornoApi();
const INICIO = `${HOY.slice(0, 4)}-01-01`;
let e: EscenarioConDescarga;
let venta: { id: string; total: string };
const cuentas = {} as Record<'caja' | 'ventas' | 'costo' | 'inventario', string>;

const reprocesar = () => e.cuenta.propietario.post(`${RUTA_DE_HECHOS}/reprocesar`, {});
const saldos = async () => ({
  caja: await saldoDeLaCuenta(cuentas.caja),
  ventas: await saldoDeLaCuenta(cuentas.ventas),
  costo: await saldoDeLaCuenta(cuentas.costo),
});

async function venderDos() {
  const { productoId } = await articuloALaVenta(e, 10);
  const respuesta = await vender(e, [productoId]);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo as { id: string; total: string };
}

async function iniciarContabilidad(): Promise<void> {
  const { propietario } = e.cuenta;
  await fijarElInicioDeLaEmpresa(e.cuenta, INICIO);
  const inicio = await propietario.put('/api/contabilidad/inicio', {
    ...{ fecha: INICIO, caso: 'desde_la_carga', mascara: '9.9.99.99' },
  });
  expect(inicio.estado, JSON.stringify(inicio.cuerpo)).toBe(200);
  const base = await prepararCuentas(propietario);
  const caja = await crearCuentaDeDetalle(propietario, { codigo: '1.8', nombre: 'Caja' });
  Object.assign(cuentas, { caja, ventas: base.ingresos, costo: base.costo, inventario: base.inventario });
  for (const [rol, cuentaId] of [
    ['caja_de_ventas', caja],
    ['ingresos_por_ventas', base.ingresos],
  ] as const) {
    const enlace = await enlazar(propietario, rol, { cuentaId });
    expect(enlace.estado, JSON.stringify(enlace.cuerpo)).toBe(200);
  }
}

beforeAll(async () => {
  e = await prepararDescarga(entorno, 'Controlcontable', ['contabilidad']);
  venta = await venderDos();
  await iniciarContabilidad();
});

describe('la venta sin factura en la contabilidad', () => {
  it('la anterior entra una sola vez, con su costo, aunque se vuelva a procesar dos veces', async () => {
    await reprocesar();
    await reprocesar();

    expect(await saldos()).toEqual({ caja: 2000, ventas: -2000, costo: 400 });
  });

  it('anularla deja todo como estaba', async () => {
    const respuesta = await anular(e, venta, { mercaderia: { volvio: true } });
    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);

    expect(await saldos()).toEqual({ caja: 0, ventas: 0, costo: 0 });
  });
});
