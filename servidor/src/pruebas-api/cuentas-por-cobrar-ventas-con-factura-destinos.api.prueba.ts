/**
 * VCJ-9 corta: dónde queda una venta con factura. En la finca sin caja el dinero sube una sola vez; la fila de la
 * bandeja de la SAT se enlaza, y la que la SAT tiene anulada no se vende.
 */
import { randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  filaDeEmitidos,
  listarEmitidos,
  subirEmitidos,
  xlsDeEmitidos,
} from './soporte/escenario-de-bandeja-de-ventas.js';
import { HOY } from './soporte/escenario-de-documentos.js';
import {
  conFactura,
  estadoDe,
  prepararConFactura,
  REGISTRAR_CON_FACTURA,
  type EscenarioConFactura,
} from './ventas-con-factura.soporte.js';
import { funciones } from './ventas-vcj8.soporte.js';
import { fijarTopeDeCobroDirecto, P } from './ventas-y-cobros.soporte.js';

const entorno = usarEntornoApi();
let e: EscenarioConFactura;
const vigente = randomUUID().toUpperCase();
const anulada = randomUUID().toUpperCase();

beforeAll(async () => {
  e = await prepararConFactura(entorno, 'facturadestinos');
  const filas = [
    filaDeEmitidos({ 'Número de Autorización': vigente }),
    filaDeEmitidos({ 'Número de Autorización': anulada, Estado: 'Anulado', 'Marca de anulado': 'Si' }),
  ];
  const subida = await subirEmitidos(e.dueno, xlsDeEmitidos(filas));
  expect(subida.estado, JSON.stringify(subida.cuerpo)).toBeLessThan(300);
});

describe('la bandeja de la SAT', () => {
  it('la fila con esa autorización queda registrada, no duplicada', async () => {
    const respuesta = await e.dueno.post(REGISTRAR_CON_FACTURA, conFactura(e, { autorizacion: vigente }));

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    const filas = (await listarEmitidos(e.dueno)).filter((fila) => fila.autorizacionFel.toUpperCase() === vigente);
    expect(filas.map((fila) => fila.estado)).not.toContain('pendiente');
    expect((await estadoDe(vigente.toLowerCase())).documentos.length).toBeLessThanOrEqual(1);
  });

  it('la que la SAT tiene anulada no se registra en una venta', async () => {
    const respuesta = await e.dueno.post(REGISTRAR_CON_FACTURA, conFactura(e, { autorizacion: anulada }));

    expect(respuesta.cuerpo.error.codigo).toBe('factura_anulada_en_la_sat');
  });
});

describe('lo ajeno', () => {
  it('un cliente o una localidad de otra cuenta no sirven', async () => {
    const cliente = await e.dueno.post(REGISTRAR_CON_FACTURA, conFactura(e, { clienteId: randomUUID() }));
    const localidad = await e.dueno.post(REGISTRAR_CON_FACTURA, conFactura(e, { localidadId: randomUUID() }));

    expect(cliente.estado).toBeGreaterThanOrEqual(400);
    expect(localidad.estado).toBeGreaterThanOrEqual(400);
    expect([cliente.estado, localidad.estado]).not.toContain(500);
  });
});

describe('la finca sin caja', () => {
  it('una venta de contado sube el dinero guardado una sola vez', async () => {
    await funciones(e.cuenta.empresaId, { caja: false });
    const directa = await e.dueno.put(`/api/${P}/cajas/${e.cajaDirectaId}`, {
      ...{ nombre: 'Venta directa', localidadId: null, bodegaId: e.bodegaId, activa: true },
    });
    expect(directa.estado, JSON.stringify(directa.cuerpo)).toBeLessThan(300);
    await fijarTopeDeCobroDirecto(entorno, e.cuenta.empresaId, 100_000);
    const guardado = async () => {
      const ruta = `/api/${P}/reportes/cobrado-sin-caja-ni-banco?desde=${HOY}&hasta=${HOY}`;
      return (await e.dueno.get(ruta)).cuerpo.dineroGuardado.saldoFinal.efectivo as string;
    };
    expect(await guardado()).toBe('0.00');
    const solicitud = conFactura(e, {
      ...{ cajaId: e.cajaDirectaId, condicion: 'contado' },
      pagos: [{ medioId: e.medios.efectivo, monto: '11200.00' }],
    });

    const respuesta = await e.dueno.post(REGISTRAR_CON_FACTURA, solicitud);

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
    expect(await guardado()).toBe('11200.00');
  });

  it('un abono posterior a una factura al crédito sigue diciendo quién vendió', async () => {
    const solicitud = conFactura(e, { cajaId: e.cajaDirectaId });
    const venta = await e.dueno.post(REGISTRAR_CON_FACTURA, solicitud);
    expect(venta.estado, JSON.stringify(venta.cuerpo)).toBe(201);
    const [{ cargoId }] = (await comoPropietario<{ cargoId: string }>(
      'select cargo_id as "cargoId" from cuentas_por_cobrar.ventas where id = $1',
      [venta.cuerpo.id],
    )) as [{ cargoId: string }];
    const abono = await e.dueno.post(`/api/${P}/cobros`, {
      ...{ clienteId: e.clienteId, forma: 'directo', medio: 'efectivo', monto: '500.00', fecha: HOY },
      aplicaciones: [{ cargoId, monto: '500.00' }],
    });
    expect(abono.estado, JSON.stringify(abono.cuerpo)).toBe(201);

    const ruta = `/api/${P}/reportes/cobrado-sin-caja-ni-banco?desde=${HOY}&hasta=${HOY}`;
    const cobros = (await e.dueno.get(ruta)).cuerpo.cobros as { id: string; vendedores: string[] }[];

    expect(cobros.find((cobro) => cobro.id === abono.cuerpo.id)?.vendedores).toHaveLength(1);
  });
});
