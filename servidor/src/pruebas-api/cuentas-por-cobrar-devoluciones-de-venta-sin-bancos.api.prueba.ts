/**
 * VCJ-14b: con Inventarios y Bancos apagados, lo que se devuelve con cheque sale de lo guardado como en Contabilidad, y
 * el reporte de lo cobrado sin caja y el aviso tras un ajuste restan las devoluciones.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { busEventos } from '../modulos/core/eventos/bus-eventos.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  contado,
  guardadoAl,
  prepararGuardado,
  reporte,
  type EscenarioDeGuardado,
} from './soporte/escenario-de-dinero-guardado.js';
import { devolver, pedidoDeDevolucion } from './ventas-con-devolucion.soporte.js';
import { P, VENTAS } from './ventas-y-cobros.soporte.js';

const entorno = usarEntornoApi();
let e: EscenarioDeGuardado;
const DIA_DE_LA_PRUEBA = '2026-12-10';
const destinos: unknown[] = [];
const dejarDeEscuchar = busEventos.suscribir(
  'cuentas-por-cobrar.devolucion_registrada',
  (datos) => void destinos.push(datos.destinoDelDinero),
);

beforeAll(async () => {
  e = await prepararGuardado(entorno, {
    nombre: 'DevolverSinBancos',
    modulos: ['terceros', 'cuentas-por-cobrar'],
    desde: DIA_DE_LA_PRUEBA,
  });
  await comoPropietario('insert into core.usuario_permisos (cuenta_id, usuario_id, permiso) values ($1, $2, $3)', [
    e.cuenta.cuentaId,
    e.autoriza.id,
    'cuentas-por-cobrar.ventas.devolver',
  ]);
});

afterAll(() => {
  vi.useRealTimers();
  dejarDeEscuchar();
});

/** Devuelve un corte de Q50.00 de una venta de dos, sin caja. */
async function devolverUno(venta: { id: string }, cambios: Record<string, unknown> = {}) {
  const datos = await e.dueno.get(`${VENTAS}/${venta.id}/devolucion`);
  const lineaId = datos.cuerpo.lineas[0].lineaId as string;
  const pedido = pedidoDeDevolucion([{ lineaId, cantidad: '1' }], {
    ...{ destino: 'entregar', recibidoPor: 'Juan', medioId: e.medios.efectivo, quien: e.dueno },
    ...cambios,
  });
  const respuesta = await devolver({ ...e, cajaId: e.cajaDirectaId }, venta.id, pedido);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
  return respuesta.cuerpo;
}

const guardado = () => guardadoAl(e, DIA_DE_LA_PRUEBA);

describe('devolver sin Inventarios ni Bancos', () => {
  it('con cheque a un cliente: baja los cheques guardados y Contabilidad lo saca de «Valores por depositar»', async () => {
    const cheque = { medioId: e.medios.cheque, referencia: 'CH-9', bancoDelCheque: 'Industrial' };
    const venta = await contado(e, 100, cheque);
    await comoPropietario('update cuentas_por_cobrar.ventas set cliente_id = $1 where id = $2', [
      e.clienteId,
      venta.id,
    ]);
    const antes = Number((await guardado()).cheques);

    await devolverUno(venta, { medioId: e.medios.cheque, referencia: 'CH-9', chequeConfirmado: true });

    expect(Number((await guardado()).cheques)).toBe(antes - 50);
    expect(destinos.at(-1)).toBe('valores_por_depositar');
  });

  it('el reporte de lo cobrado sin caja resta lo devuelto', async () => {
    const antes = (await reporte(e, DIA_DE_LA_PRUEBA, DIA_DE_LA_PRUEBA)).contadoSinCaja;

    await devolverUno(await contado(e, 100));

    const despues = (await reporte(e, DIA_DE_LA_PRUEBA, DIA_DE_LA_PRUEBA)).contadoSinCaja;
    expect(Number(despues.devuelto)).toBe(Number(antes.devuelto) + 50);
    expect(Number(despues.neto)).toBe(Number(antes.neto) + 50);
  });

  it('una devolución anotada después de un ajuste por faltante sale en el aviso', async () => {
    const venta = await contado(e, 100);
    const conteo = await e.dueno.post(`/api/${P}/conteos-de-valores`, { efectivo: '1.00' });
    expect(conteo.estado, JSON.stringify(conteo.cuerpo)).toBe(201);
    const ajuste = await e.dueno.post(`/api/${P}/conteos-de-valores/${conteo.cuerpo.id}/ajustes`, {
      ...{ tipo: 'faltante', destinoDelFaltante: 'perdida', motivo: 'Vuelto mal dado' },
    });
    expect(ajuste.estado, JSON.stringify(ajuste.cuerpo)).toBe(201);

    const devuelta = await devolverUno(venta);

    const { anotadoDespuesDeUnAjuste } = await reporte(e, DIA_DE_LA_PRUEBA, DIA_DE_LA_PRUEBA);
    expect(anotadoDespuesDeUnAjuste).toContainEqual(
      expect.objectContaining({ tipo: 'devolucion', documento: `DV-${devuelta.numero}-${devuelta.anioDeNumero}` }),
    );
  });
});
