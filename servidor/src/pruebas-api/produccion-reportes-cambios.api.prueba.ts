/** PRO-6: el estado de costo cuando cambia un costo: cadena de lotes, lo pendiente y lo que va al costo de ventas. */
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { fijarVariable } from './soporte/escenario-de-ajustes.js';
import { armarHechosDeLotes } from './soporte/escenario-de-hechos-de-lotes.js';
import { HOY } from './soporte/escenario-de-documentos.js';
import { crearBodega, salida } from './soporte/escenario-de-kardex.js';
import { comprar as comprarConFactura, costoAdicional } from './soporte/escenario-de-notas.js';
import { anotar, anular, lote, usuarioConBodegas } from './soporte/escenario-de-lotes.js';
import { prepararMermelada, type Mermelada } from './soporte/escenario-de-mermelada.js';
import { articulo, comprar, crearReceta, publicarReceta, renglon } from './soporte/escenario-de-produccion.js';

/** Hasta hoy: el cambio de costo que llega tarde se cuenta en la fecha en que se anota. */
const PERIODO = `desde=2026-01-01&hasta=${HOY}`;

const entorno = usarEntornoApi();
let h: Awaited<ReturnType<typeof armarHechosDeLotes>>;

beforeAll(async () => {
  h = await armarHechosDeLotes(entorno, 'cambiosenreporte', { otrosModulos: ['cuentas-por-cobrar'] });
});

const propietario = () => h.e.cuenta.propietario;

async function estadoDeCosto(cliente = propietario()) {
  const respuesta = await cliente.get(`/api/produccion/reportes/estado-de-costo?${PERIODO}`);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  const filas = [...respuesta.cuerpo.filas, ...respuesta.cuerpo.secciones[0].filas] as Record<string, string>[];
  const montos = Object.fromEntries(filas.map((f) => [f.concepto, f.monto]));
  return { montos, notas: (respuesta.cuerpo.notas as string[]).join(' ') };
}

/** La fresa pasa de 8.00 a 8.50 con una compra anterior al lote que se anota tarde. */
const encarecerLaFresa = (m: Mermelada) =>
  comprar(h.e, { articuloId: m.fresa, cantidad: '200', costoTotal: '1800.00' });

/** Otra receta que usa como ingrediente lo que sale del lote de mermelada. */
async function anotarPastel(m: Mermelada, fecha: string) {
  const { unidad } = h.e.unidades;
  const producto = await articulo(h.e, unidad, { manejaLotes: true, tipoDeInventario: 'producto_terminado' });
  const receta = await crearReceta(propietario(), {
    ...{ articuloId: producto, nombre: `Pastel ${producto}`, unidadId: unidad, rendimiento: '10' },
    renglones: [renglon({ articuloId: m.producto, cantidad: '20', unidadId: unidad }, 'Mermelada')],
  });
  expect(receta.estado, JSON.stringify(receta.cuerpo)).toBe(201);
  expect((await publicarReceta(propietario(), receta.cuerpo.id)).estado).toBe(200);
  const version = (await propietario().get(`/api/produccion/recetas/${receta.cuerpo.id}`)).cuerpo.versiones[0];
  const consumos = [{ renglonId: version.renglones[0].id, articuloId: m.producto, usada: '20' }];
  const cambios = { recetaId: receta.cuerpo.id, cantidadPreparada: '10', cantidadProducida: '10', consumos, fecha };
  await anotar(propietario(), lote(h.e, m, cambios));
}

describe('lo pendiente de poner al día', () => {
  it('solo cuenta lotes que se ven y siguen terminados', async () => {
    const m = await prepararMermelada(h.e);
    const { orden } = await anotar(propietario(), lote(h.e, m));
    await encarecerLaFresa(m);
    const permisos = ['produccion.reportes.ver', 'produccion.costos.ver'];
    const bodegaIds = [await crearBodega(propietario())];
    const deOtra = await usuarioConBodegas(entorno, h.e, { nombres: 'Sara', permisos, bodegaIds });

    expect((await estadoDeCosto()).notas).toContain('por poner al día (Q 37.50)');
    expect((await estadoDeCosto(deOtra)).notas).not.toContain('por poner al día');
    expect((await anular(propietario(), orden.id)).estado).toBe(200);
    expect((await estadoDeCosto()).notas).not.toContain('por poner al día');
  });
});

const ponerAlDia = async () => (await propietario().post('/api/produccion/costos/poner-al-dia')).cuerpo;

/** El lote de 100 frascos de noviembre; 20 se usan en un pastel y 30 salen a gasto el mismo mes. */
async function mermeladaYaUsada(m: Mermelada) {
  const fecha = '2026-11-28';
  const { orden } = await anotar(propietario(), lote(h.e, m, { fecha, cantidadProducida: '100' }));
  await anotarPastel(m, fecha);
  const renglones = [{ articuloId: m.producto, cantidad: '30', loteId: orden.loteId }];
  const sacados = await salida(propietario(), h.e, { bodegaId: h.e.bodegaId, fecha, renglones });
  expect(sacados.estado, JSON.stringify(sacados.cuerpo)).toBe(201);
}

describe('lo producido ya se usó en otro lote y en otra cosa (caso F)', () => {
  it('el cambio se cuenta una vez', async () => {
    const m = await prepararMermelada(h.e);
    const antes = (await estadoDeCosto()).montos;
    await mermeladaYaUsada(m);
    await encarecerLaFresa(m);

    expect((await ponerAlDia()).actualizaciones).toBe(2);

    const despues = (await estadoDeCosto()).montos;
    expect(antes['Cambios de costo puestos al día']).toBeUndefined();
    expect(despues['Cambios de costo puestos al día']).toBe('37.50');
  });

  it('con todo al costo de ventas, lo que llega después de consumido sale en su renglón', async () => {
    const m = await prepararMermelada(h.e);
    const { entradaId } = await comprarConFactura(h.base.e, m.fresa, { cantidad: '200', costo: 1600, dias: 100 });
    await mermeladaYaUsada(m);
    const flete = await costoAdicional(h.base.e, { entradaIds: [entradaId], monto: '40.00', dias: 0 });
    expect(flete.estado, JSON.stringify(flete.cuerpo)).toBe(201);
    await ponerAlDia();

    const segunDestino = (await estadoDeCosto()).montos;
    const variable = { clave: 'contabilidad.inventarios.ajuste_de_lo_salido', valor: 'costo_de_ventas' };
    await fijarVariable(entorno, h.e, variable);
    const todoAlCosto = (await estadoDeCosto()).montos;

    const renglon = 'De ello, cambios de costo de lo que salió sin venderse';
    expect(segunDestino[renglon]).toBeUndefined();
    expect(todoAlCosto[renglon]).toMatch(/^[1-9]/);
    expect(todoAlCosto['Costo de lo vendido']).toBe(todoAlCosto[renglon]);
  });
});
