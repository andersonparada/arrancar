/**
 * CIERRE-CIFRAS: anular en diciembre una venta de noviembre no cambia noviembre, ni en el kardex ni en el mayor, esté
 * cerrado o no: el ingreso y su costo se revierten el mismo día. 100 unidades a Q10.00 y ventas de 40 por Q600.00.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import {
  crearProducto,
  darPermiso,
  prepararDescarga,
  type EscenarioConDescarga,
} from './ventas-con-descarga.soporte.js';
import { autorizarVenta, P, VENTAS, ventaDe } from './ventas-y-cobros.soporte.js';
import {
  reclasificacionDe,
  type DestinoDeLaMercaderia,
} from '../modulos/cuentas-por-cobrar/dominio/descarga-de-venta.js';
import { crearCuentaDeDetalle, fijarElInicioDeLaEmpresa } from './soporte/contabilidad-de-modulos.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { cerrarMes } from './soporte/escenario-de-cierre-mensual.js';
import { cerrarMes as cerrarMesDeInventarios } from './soporte/escenario-de-cierres.js';
import { viajarA } from './soporte/escenario-de-dinero-guardado.js';
import { enlazar, prepararCuentas, type Cuentas } from './soporte/escenario-de-hechos-de-inventarios.js';
import { crearArticulo, entrada } from './soporte/escenario-de-kardex.js';

const INICIO = '2026-11-01';
const MERMA = { volvio: false, causa: 'merma' as const, causaConcreta: 'sin_causa_exceptuada' as const };
const entorno = usarEntornoApi();
let e: EscenarioConDescarga;
let cuentas: Cuentas;
let articuloId: string;
const ventas: { id: string; total: string }[] = [];

async function bien(peticion: Promise<{ estado: number; cuerpo: any }>) {
  const respuesta = await peticion;
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBeLessThan(300);
  return respuesta.cuerpo;
}

async function iniciarContabilidad(): Promise<void> {
  const { propietario } = e.cuenta;
  await fijarElInicioDeLaEmpresa(e.cuenta, INICIO);
  await bien(
    propietario.put('/api/contabilidad/inicio', { fecha: INICIO, caso: 'desde_la_carga', mascara: '9.9.99.99' }),
  );
  cuentas = await prepararCuentas(propietario);
  const caja = await crearCuentaDeDetalle(propietario, { codigo: '1.8', nombre: 'Caja' });
  const sinCompra = await crearCuentaDeDetalle(propietario, { codigo: '6.9', nombre: 'Producido', resultados: true });
  const enlaceDeLoProducido = await enlazar(propietario, 'entradas_sin_compra', {
    ...{ cuentaId: sinCompra, llave: 'produccion_propia' },
  });
  expect(enlaceDeLoProducido.estado, JSON.stringify(enlaceDeLoProducido.cuerpo)).toBe(200);
  for (const [rol, cuentaId] of [
    ['caja_de_ventas', caja],
    ['ingresos_por_ventas', cuentas.ingresos],
  ] as const) {
    const enlace = await enlazar(propietario, rol, { cuentaId });
    expect(enlace.estado, JSON.stringify(enlace.cuerpo)).toBe(200);
  }
}

async function prepararLaMercaderia(): Promise<string> {
  articuloId = await crearArticulo(e.cuenta.propietario, e.referencias);
  await bien(
    entrada(e.cuenta.propietario, {
      ...{ bodegaId: e.bodegaId, fecha: INICIO },
      renglones: [{ articuloId, cantidad: '150', costoTotal: '1500.00' }],
    }),
  );
  return crearProducto(e, { articuloId, precio: '15.00' });
}

async function anularEnDiciembre(venta: { id: string }, mercaderia: typeof MERMA | { volvio: true }) {
  const autorizacionId = await autorizarVenta(e, {
    ...{ accion: 'anular_venta', referencia: venta.id, montoEnCentavos: 60_000 },
    ...{ solicita: e.cuenta.propietario, reclasificacion: reclasificacionDe(mercaderia as DestinoDeLaMercaderia) },
  });
  await bien(
    e.cuenta.propietario.post(`${VENTAS}/${venta.id}/anular`, { motivo: 'Se anuló', autorizacionId, mercaderia }),
  );
}

/** Debe menos Haber (centavos) de la cuenta entre dos fechas. */
async function mayor(cuentaId: string, desde: string, hasta: string): Promise<number> {
  const [fila] = await comoPropietario<{ saldo: string }>(
    `select coalesce(sum(round((l.debe - l.haber) * 100)), 0)::text as saldo
       from contabilidad.lineas_de_partida l join contabilidad.partidas p on p.id = l.partida_id
      where l.cuenta_id = $1 and p.estado = 'contabilizada' and p.fecha between $2 and $3`,
    [cuentaId, desde, hasta],
  );
  return Number(fila!.saldo);
}

const unidadesAl = async (fecha: string) => {
  const [fila] = await comoPropietario<{ total: string }>(
    `select coalesce(sum(cantidad), 0)::text as total from inventarios.movimientos
      where articulo_id = $1 and vigente and fecha <= $2`,
    [articuloId, fecha],
  );
  return Number(fila!.total);
};

async function utilidad(desde: string, hasta: string): Promise<number> {
  return -(await mayor(cuentas.ingresos, desde, hasta)) - (await mayor(cuentas.costo, desde, hasta));
}

/** Noviembre como quedó: 30 unidades (Q300.00) en el kardex y en el mayor, y Q600.00 de utilidad de las tres ventas. */
async function noviembreNoCambio(): Promise<void> {
  expect(await unidadesAl('2026-11-30')).toBe(30);
  expect(await mayor(cuentas.inventario, INICIO, '2026-11-30')).toBe(30_000);
  expect(await utilidad(INICIO, '2026-11-30')).toBe(60_000);
  const cuadraturas = await bien(e.cuenta.propietario.get('/api/contabilidad/reportes/cuadraturas?corte=2026-11-30'));
  expect(cuadraturas.diferencias).toEqual([]);
}

beforeAll(async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: Date.parse('2026-11-12T18:00:00Z') });
  e = await prepararDescarga(entorno, 'Otromes', ['contabilidad']);
  await iniciarContabilidad();
  await darPermiso(e, e.encargadoId, 'inventarios.ajustes.aprobar');
  const productoId = await prepararLaMercaderia();
  for (let i = 0; i < 3; i += 1) {
    ventas.push(
      await bien(
        e.vendedor.post(
          VENTAS,
          ventaDe(e, {
            lineas: [{ productoId, cantidad: '40' }],
            pagos: [{ medioId: e.medios.efectivo, monto: '600.00' }],
          }),
        ),
      ),
    );
  }
  await viajarA('2026-12-05', [e.cuenta.propietario, e.vendedor, e.encargado]);
});

afterAll(() => {
  vi.useRealTimers();
});

describe(`anular en diciembre una venta de noviembre (${P})`, () => {
  it('sin ningún mes cerrado, la mercadería vuelve con fecha de hoy y noviembre no cambia', async () => {
    await anularEnDiciembre(ventas[0]!, { volvio: true });

    await noviembreNoCambio();
    expect(await unidadesAl('2026-12-31')).toBe(70);
    expect(await utilidad('2026-12-01', '2026-12-31')).toBe(-20_000);
  });

  it('con Contabilidad cerrada e Inventarios abierto, tampoco', async () => {
    const cierre = await cerrarMes(e.cuenta.propietario, 11, { motivo: 'Sin caja cuadrada' });
    expect(cierre.estado, JSON.stringify(cierre.cuerpo)).toBe(200);

    await anularEnDiciembre(ventas[1]!, { volvio: true });

    await noviembreNoCambio();
    expect(await utilidad('2026-12-01', '2026-12-31')).toBe(-40_000);
  });

  it('con Inventarios cerrado y merma, la mercadería vuelve y sale como faltante de hoy', async () => {
    const cierre = await cerrarMesDeInventarios(e.cuenta.propietario, '2026-11-01', {});
    expect(cierre.estado, JSON.stringify(cierre.cuerpo)).toBeLessThan(300);

    await anularEnDiciembre(ventas[2]!, MERMA);

    await noviembreNoCambio();
    expect(await unidadesAl('2026-12-31')).toBe(110);
    // Cada anulación baja Q200.00: el costo vuelve al costo de ventas; la merma es aparte, como pérdida.
    expect(await utilidad('2026-12-01', '2026-12-31')).toBe(-60_000);
  });
});
