/**
 * FEL-C13 (respuesta del representante, 2026-12-29): lo pagado con el saldo de una devolución fuera de plazo vuelve a
 * favor con la misma marca, y la ficha del saldo se identifica según la empresa.
 */
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { registrarCliente } from './soporte/escenario-de-ventas.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';
import { darPorEntregadas } from './ventas-anular-certificada.soporte.js';
import type { EscenarioConCertificador } from './ventas-con-certificador.soporte.js';
import {
  anularDevolucion,
  devolver as devolverDeControl,
  pedidoDeDevolucion,
} from './ventas-con-devolucion.soporte.js';
import { conCertificador, usarDevolucionesCertificadas } from './ventas-devolver-certificada.escenario.js';
import { vencer } from './ventas-devolver-certificada.soporte.js';
import { anular, vender as venderDeControl } from './ventas-vcj8.soporte.js';
import { P, VENTAS } from './ventas-y-cobros.soporte.js';

const entorno = usarEntornoApi();
const devoluciones = usarDevolucionesCertificadas(entorno);
let e: EscenarioConCertificador;

beforeAll(async () => {
  e = await devoluciones.preparar('saldoheredado');
});

beforeEach(async () => {
  await darPorEntregadas();
  devoluciones.motorNuevo();
});

const { deTres, vender, pedido, devolver } = devoluciones;

const abonoDeLaDevolucion = async (devolucionId: string) => {
  const [fila] = await comoPropietario<{ id: string }>(
    'select id from cuentas_por_cobrar.documentos where devolucion_de_venta_id = $1',
    [devolucionId],
  );
  return fila!.id;
};

const aplicar = async (abonoId: string, ventaId: string, monto: string) => {
  const [venta] = await comoPropietario<{ cargo_id: string }>(
    'select cargo_id from cuentas_por_cobrar.ventas where id = $1',
    [ventaId],
  );
  const respuesta = await e.dueno.post(`/api/${P}/abonos/${abonoId}/aplicar`, {
    aplicaciones: [{ cargoId: venta!.cargo_id, monto }],
  });
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBeLessThan(300);
};

/** Una devolución fuera de plazo de toda una venta: Q336.00 a favor, marcados. */
async function saldoFueraDePlazo() {
  const { id, lineaId } = await deTres();
  await vencer(id);
  const aFavor = { destino: 'a_favor', clienteDelSaldoId: e.clienteId };
  const respuesta = await devolver(id, pedido(lineaId, '3', aFavor));
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  return abonoDeLaDevolucion(respuesta.cuerpo.devolucion.id);
}

/** Tres unidades sin factura; lo que no se paga en efectivo queda al crédito. */
async function compra(enEfectivo: string | null = null) {
  const venta = await venderDeControl(e, {
    ...{ motivoDeControl: 'pendiente_de_fel', clienteId: e.clienteId, condicion: enEfectivo ? 'mixto' : 'credito' },
    pagos: enEfectivo ? [{ medioId: e.medios.efectivo, monto: enEfectivo }] : [],
    lineas: [{ productoId: e.maizId, cantidad: '3' }],
  });
  return { total: venta.total as string, id: venta.id as string, lineaId: venta.lineas[0].id as string };
}

/** Devuelve de una compra pidiendo el efectivo. */
const pidiendoEfectivo = (venta: { id: string; lineaId: string }, cantidad: string) =>
  devolverDeControl(e, venta.id, {
    ...pedidoDeDevolucion([{ lineaId: venta.lineaId, cantidad }], {
      ...{ destino: 'entregar', medioId: e.medios.efectivo, recibidoPor: 'Juan Pérez' },
    }),
    quien: e.dueno,
  });

const sacarSaldo = (abonoId: string, monto: string) => ({
  ...{ clienteId: e.clienteId, motivo: 'Pide su dinero', medio: 'transferencia', referencia: 'TR-1' },
  ...{ recibidoPor: 'Juan', origenes: [{ abonoId, monto }] },
});

let petra: ReturnType<typeof crearUsuarioConPermisos> | null = null;

/** Alguien sin el permiso especial intenta sacarlo como dinero. */
async function sinElPermiso(abonoId: string, monto: string) {
  const persona = await (petra ??= crearUsuarioConPermisos(entorno, e.cuenta, {
    nombres: 'Petra',
    apellidos: 'Lopez',
    permisos: ['cuentas-por-cobrar.devoluciones.crear'],
  }));
  return (await persona.post(`/api/${P}/devoluciones`, sacarSaldo(abonoId, monto))).cuerpo;
}

const SIN_PERMISO = { error: { codigo: 'dinero_fuera_de_plazo_sin_permiso' } };

describe('devolver una compra pagada con saldo de una devolución fuera de plazo', () => {
  it('pagada solo con saldo, vuelve a favor y sigue marcado, también en la segunda vuelta', async () => {
    const saldo = await saldoFueraDePlazo();
    const b = await compra();
    await aplicar(saldo, b.id, '336.00');
    const datos = (await e.dueno.get(`${VENTAS}/${b.id}/devolucion`)).cuerpo;

    const vuelta = await pidiendoEfectivo(b, '1');

    expect(datos).toMatchObject({ soloAFavor: '336.00', destinosPosibles: ['a_favor'] });
    expect(vuelta.cuerpo, JSON.stringify(vuelta.cuerpo)).toMatchObject({ entregado: '0.00', aFavor: '112.00' });
    const heredado = await abonoDeLaDevolucion(vuelta.cuerpo.id);
    expect(await sinElPermiso(heredado, '112.00')).toMatchObject(SIN_PERMISO);

    const c = await compra('224.00');
    await aplicar(heredado, c.id, '112.00');
    const segunda = await pidiendoEfectivo(c, '3');
    expect(segunda.cuerpo, JSON.stringify(segunda.cuerpo)).toMatchObject({ entregado: '224.00', aFavor: '112.00' });
    expect(await sinElPermiso(await abonoDeLaDevolucion(segunda.cuerpo.id), '112.00')).toMatchObject(SIN_PERMISO);
  });

  it('en una compra mixta, dos devoluciones parciales cuentan primero el dinero real', async () => {
    const saldo = await saldoFueraDePlazo();
    const b = await compra('224.00');
    await aplicar(saldo, b.id, '112.00');

    const primera = await pidiendoEfectivo(b, '1');
    const segunda = await pidiendoEfectivo(b, '2');

    expect(primera.cuerpo, JSON.stringify(primera.cuerpo)).toMatchObject({ entregado: '112.00', aFavor: '0.00' });
    expect(segunda.cuerpo, JSON.stringify(segunda.cuerpo)).toMatchObject({ entregado: '112.00', aFavor: '112.00' });
    const heredado = await abonoDeLaDevolucion(segunda.cuerpo.id);
    expect(await sinElPermiso(heredado, '112.00')).toMatchObject(SIN_PERMISO);
    const anulada = await anularDevolucion(e, segunda.cuerpo, { quien: e.dueno });
    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBe(200);
  });

  it('al anular esa compra, el saldo vuelve a estar libre con su marca', async () => {
    const saldo = await saldoFueraDePlazo();
    const b = await compra();
    await aplicar(saldo, b.id, '336.00');

    const [aplicacion] = await comoPropietario<{ id: string }>(
      'select id from cuentas_por_cobrar.aplicaciones_de_abonos where abono_id = $1 and vigente',
      [saldo],
    );
    const quitada = await e.dueno.post(`/api/${P}/aplicaciones-de-abonos/${aplicacion!.id}/quitar`, {
      motivo: 'Se anula la compra',
    });
    expect(quitada.estado, JSON.stringify(quitada.cuerpo)).toBeLessThan(300);
    const anulada = await anular(e, b, { solicita: e.dueno, cambios: { mercaderia: { volvio: true } } });

    expect(anulada.estado, JSON.stringify(anulada.cuerpo)).toBeLessThan(300);
    expect(await sinElPermiso(saldo, '336.00')).toMatchObject(SIN_PERMISO);
  });
});

describe('la ficha a cuyo nombre queda el saldo, sin NIT ni DPI', () => {
  const exigirla = async (valor: 'avisar' | 'exigir') => {
    await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: e.cuenta.empresaId });
    const ruta = `/api/configuracion/${P}.devoluciones.identificacion_del_saldo`;
    expect((await entorno.soporte.put(ruta, { nivel: 'empresa', valor })).estado).toBe(204);
  };

  /** Devuelve de una venta sin cliente, fuera de plazo, a nombre de una ficha sin NIT ni DPI. */
  const aNombreDeQuienNoLoDio = async () => {
    const { clienteId } = await registrarCliente(e.cuenta, `Sin Documento ${crypto.randomUUID().slice(0, 8)}`);
    const { id, lineaId } = await vender({ clienteId: undefined });
    await vencer(id);
    const cuerpo = pedido(lineaId, '1', { destino: 'a_favor', clienteDelSaldoId: clienteId });
    return e.dueno.post(conCertificador(id), cuerpo);
  };

  it('por omisión deja seguir y la empresa puede exigirlo', async () => {
    const avisando = await aNombreDeQuienNoLoDio();
    await exigirla('exigir');
    const exigiendo = await aNombreDeQuienNoLoDio();
    await exigirla('avisar');

    // Sin autorización todavía: avisando, el rechazo es por eso y no por la ficha.
    expect(avisando.cuerpo.error?.codigo).not.toBe('ficha_del_saldo_sin_identificacion');
    expect(exigiendo.cuerpo.error?.codigo, JSON.stringify(exigiendo.cuerpo)).toBe('ficha_del_saldo_sin_identificacion');
  });
});
