/** PRO-6R: un traslado entre bodegas no es una salida de la empresa; el estado de costo cuadra con el kardex. */
import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { armarHechosDeLotes } from './soporte/escenario-de-hechos-de-lotes.js';
import { crearBodega } from './soporte/escenario-de-kardex.js';
import { FECHA, anotar, lote, usuarioConBodegas } from './soporte/escenario-de-lotes.js';
import { prepararMermelada, type Mermelada } from './soporte/escenario-de-mermelada.js';
import { fijarTransito, trasladar } from './soporte/escenario-de-traslados.js';

const PERIODO = `desde=2026-01-01&hasta=${FECHA}`;
const OTRAS = ['Menos: otras salidas, netas (pérdidas, donaciones, compras y ajustes)'];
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

/** Un lote de 100 frascos en 1,300.00 y la mitad enviada a la tienda ese mismo día. */
async function loteConLaMitadEnviada(m: Mermelada) {
  const { orden } = await anotar(propietario(), lote(h.e, m, { cantidadProducida: '100' }));
  const renglones = [{ articuloId: m.producto, cantidad: '50', loteId: orden.loteId }];
  const datos = { origen: h.e.bodegaId, destino: tienda, fecha: FECHA, renglones };
  const enviado = await trasladar(propietario(), datos);
  expect(enviado.estado, JSON.stringify(enviado.cuerpo)).toBe(201);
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
    const permisos = ['produccion.reportes.ver', 'produccion.costos.ver'];
    const quien = { nombres: 'Sara', permisos, bodegaIds: [h.e.bodegaId] };
    const delOrigen = await estadoDeCosto(await usuarioConBodegas(entorno, h.e, quien));
    // Para esa persona los dos envíos sí salieron: 700.00 y 650.00.
    expect(delOrigen[OTRAS[0]!]).toBe('1350.00');
    expect(delOrigen[AL_TERMINAR]).toBe('2750.00');
  });
});
