/** PRO-6R: un traslado entre bodegas no es una salida de la empresa; el estado de costo cuadra con el kardex. */
import { randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import '../modulos/core/contratos/inventarios.contratos.js';
import { mediador } from '../modulos/core/mediador/contexto.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { armarHechosDeLotes } from './soporte/escenario-de-hechos-de-lotes.js';
import { crearBodega } from './soporte/escenario-de-kardex.js';
import { FECHA, anotar, lote, usuarioConBodegas } from './soporte/escenario-de-lotes.js';
import { prepararMermelada, type Mermelada } from './soporte/escenario-de-mermelada.js';
import { anularTraslado, fijarTransito, recibir, trasladar } from './soporte/escenario-de-traslados.js';
import { operadorDeLaCuenta } from './soporte/ordenes-de-bancos.js';

const PERIODO = `desde=2026-01-01&hasta=${FECHA}`;
const OTRAS = ['Menos: otras salidas, netas (pérdidas, donaciones, compras y ajustes)'];
const TRASLADOS = 'Menos: traslados con otras bodegas, netos';
const OTRAS_EN_PROCESO = 'Menos: otras salidas de lo que estaba en proceso';
const AL_TERMINAR = 'Menos: producto terminado al terminar';

const entorno = usarEntornoApi();
let h: Awaited<ReturnType<typeof armarHechosDeLotes>>;
let tienda: string;

beforeAll(async () => {
  h = await armarHechosDeLotes(entorno, 'trasladosenreporte', { otrosModulos: ['cuentas-por-cobrar'] });
  tienda = await crearBodega(propietario());
});

const propietario = () => h.e.cuenta.propietario;

async function estadoDeCosto(cliente: ClienteApi = propietario()) {
  const respuesta = await cliente.get(`/api/produccion/reportes/estado-de-costo?${PERIODO}`);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  const filas = [...respuesta.cuerpo.filas, ...respuesta.cuerpo.secciones[0].filas] as Record<string, string>[];
  return Object.fromEntries(filas.map((f) => [f.concepto, f.monto]));
}

/** El `saldo_valor` del último movimiento de cada artículo que se hace aquí: con lo que cuadra la contabilidad. */
async function valorEnElKardex(): Promise<string> {
  const [fila] = await comoPropietario<{ valor: string }>(
    `select coalesce(sum(saldo_valor), 0)::numeric(14,2)::text as valor from (
       select distinct on (m.articulo_id) m.saldo_valor from inventarios.movimientos m
         join produccion.recetas r on r.articulo_id = m.articulo_id and r.se_hace = 'por_lote'
        where m.vigente and m.empresa_id = $1 and m.fecha <= $2::date
        order by m.articulo_id, m.fecha desc, m.orden_del_dia desc, m.secuencia desc) ultimos`,
    [h.e.cuenta.empresaId, FECHA],
  );
  return fila!.valor;
}

/** Un lote de 100 frascos en 1,300.00 y la mitad enviada a otra bodega ese mismo día. */
async function loteConLaMitadEnviada(m: Mermelada, destino = tienda) {
  const { orden } = await anotar(propietario(), lote(h.e, m, { cantidadProducida: '100' }));
  const renglones = [{ articuloId: m.producto, cantidad: '50', loteId: orden.loteId }];
  const datos = { origen: h.e.bodegaId, destino, fecha: FECHA, renglones };
  const enviado = await trasladar(propietario(), datos);
  expect(enviado.estado, JSON.stringify(enviado.cuerpo)).toBe(201);
  return { documentoId: enviado.cuerpo.id as string, loteId: orden.loteId as string };
}

async function quienSoloVe(nombres: string, bodegaId: string) {
  const permisos = ['produccion.reportes.ver', 'produccion.costos.ver'];
  return usuarioConBodegas(entorno, h.e, { nombres, permisos, bodegaIds: [bodegaId] });
}

async function vender(bodegaId: string, renglon: { articuloId: string; cantidad: string; loteId: string }) {
  const operador = await operadorDeLaCuenta(h.e.cuenta);
  await mediador.enviar(operador, 'inventarios.registrar_salida_por_venta', {
    origen: { modulo: 'cuentas-por-cobrar', documentoId: randomUUID() },
    ...{ bodegaId, fecha: FECHA },
    renglones: [renglon],
  });
}

async function esperarCuadrado(valor: string) {
  const montos = await estadoDeCosto();
  expect(await valorEnElKardex()).toBe(valor);
  expect(montos[AL_TERMINAR]).toBe(valor);
  expect(montos['Costo de lo vendido']).toBe('0.00');
  for (const renglon of [...OTRAS, OTRAS_EN_PROCESO]) expect(montos[renglon]).toBeUndefined();
}

describe('el estado de costo con traslados', () => {
  it('traslado y, el mismo día, un segundo lote más caro', async () => {
    const m = await prepararMermelada(h.e);
    await loteConLaMitadEnviada(m);

    await anotar(propietario(), lote(h.e, m, { cantidadProducida: '100', manoDeObra: '350.00' }));

    await esperarCuadrado('2800.00');
  });

  // Sigue sobre el anterior: a sus 2,800.00 suma otro artículo, con la mitad en camino.
  it('lo que va en camino al corte sigue en el inventario; a quien solo ve el origen le salió', async () => {
    await fijarTransito(entorno, h.e, true);
    await loteConLaMitadEnviada(await prepararMermelada(h.e));

    await esperarCuadrado('4100.00');
    const delOrigen = await estadoDeCosto(await quienSoloVe('Sara', h.e.bodegaId));
    // Para esa persona los dos envíos sí salieron: 700.00 y 650.00.
    expect(delOrigen[TRASLADOS]).toBe('1350.00');
    expect(delOrigen[OTRAS[0]!]).toBeUndefined();
    expect(delOrigen[AL_TERMINAR]).toBe('2750.00');
  });

  it('a quien solo ve el destino no le resta lo de la bodega de origen: en tránsito, recibido y vendido', async () => {
    const sucursal = await crearBodega(propietario());
    const m = await prepararMermelada(h.e);
    const { documentoId, loteId } = await loteConLaMitadEnviada(m, sucursal);
    const delDestino = await quienSoloVe('Delia', sucursal);

    const enTransito = await estadoDeCosto(delDestino);
    expect(enTransito[AL_TERMINAR]).toBe('0.00');
    expect(enTransito[OTRAS[0]!]).toBeUndefined();
    expect(enTransito[TRASLADOS]).toBeUndefined();

    const recibido = await recibir(propietario(), documentoId, { fecha: FECHA });
    expect(recibido.estado, JSON.stringify(recibido.cuerpo)).toBeLessThan(300);
    expect((await estadoDeCosto(delDestino))[AL_TERMINAR]).toBe('650.00');

    await vender(sucursal, { articuloId: m.producto, cantidad: '30', loteId });
    const vendido = await estadoDeCosto(delDestino);
    expect(vendido[AL_TERMINAR]).toBe('260.00');
    // Para esa persona el traslado sí le entró, y la venta no es de las «otras salidas».
    expect(vendido[TRASLADOS]).toBe('-650.00');
    expect(vendido[OTRAS[0]!]).toBeUndefined();
    expect(vendido['Costo de lo vendido']).toBe('390.00');
  });

  it('un cambio de costo posterior corrige las dos puntas también para quien solo ve el destino', async () => {
    await fijarTransito(entorno, h.e, false);
    const bodega = await crearBodega(propietario());
    const m = await prepararMermelada(h.e);
    await loteConLaMitadEnviada(m, bodega);

    await anotar(propietario(), lote(h.e, m, { cantidadProducida: '100', manoDeObra: '350.00' }));

    // 50 frascos a 14.00: lo que salió de una bodega es lo que entró a la otra.
    const delDestino = await estadoDeCosto(await quienSoloVe('Elena', bodega));
    expect(delDestino[AL_TERMINAR]).toBe('700.00');
    expect(delDestino[TRASLADOS]).toBe('-700.00');
    expect(delDestino[OTRAS[0]!]).toBeUndefined();
  });

  it('un traslado anulado no deja nada en el estado de costo', async () => {
    const bodega = await crearBodega(propietario());
    const antes = await estadoDeCosto();
    const m = await prepararMermelada(h.e);
    const { documentoId } = await loteConLaMitadEnviada(m, bodega);

    const anulado = await anularTraslado(propietario(), documentoId);

    expect(anulado.estado, JSON.stringify(anulado.cuerpo)).toBeLessThan(300);
    const despues = await estadoDeCosto();
    expect(despues[AL_TERMINAR]).toBe(await valorEnElKardex());
    expect(Number(despues[AL_TERMINAR])).toBeCloseTo(Number(antes[AL_TERMINAR]) + 1300, 2);
    const delDestino = await estadoDeCosto(await quienSoloVe('Rosa', bodega));
    expect(delDestino[AL_TERMINAR]).toBe('0.00');
    expect(delDestino[TRASLADOS]).toBeUndefined();
  });
});
