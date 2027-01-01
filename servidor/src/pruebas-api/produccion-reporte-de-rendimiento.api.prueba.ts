/** PRO-8f: el rendimiento de los lotes de varios productos, contra el kardex y contra la ficha de cada lote. */
import { beforeAll, describe, expect, it } from 'vitest';
import { filasDeExcel } from './soporte/apertura-por-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { comprarAtrasado, ficha, ponerAlDia } from './soporte/escenario-de-costos-de-varios.js';
import { FECHA, anotar, anular, prepararLotes, usuarioConBodegas } from './soporte/escenario-de-lotes.js';
import {
  CANAL,
  comprarBase,
  loteDeVarios,
  ponerConversiones,
  prepararDespiece,
  type Despiece,
} from './soporte/escenario-de-lotes-de-varios.js';
import type { EscenarioDeProduccion } from './soporte/escenario-de-produccion.js';

const REPORTES = '/api/produccion/reportes';
const PERIODO = `desde=${FECHA}&hasta=${FECHA}`;

const entorno = usarEntornoApi();
let e: EscenarioDeProduccion;
let canal: Despiece;
let queseria: Despiece;
let deLaCanal: string;
let deLaLeche: string;

const propietario = () => e.cuenta.propietario;

async function ver(clave = 'rendimiento', cliente = propietario()) {
  const respuesta = await cliente.get(`${REPORTES}/${clave}?${PERIODO}`);
  expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
  return respuesta.cuerpo;
}

type Fila = Record<string, string | number | null>;
const seccion = (reporte: { secciones: { clave: string; filas: Fila[] }[] }, clave: string): Fila[] =>
  reporte.secciones.find((s) => s.clave === clave)!.filas;

const centavos = (monto: unknown) => Math.round(Number(monto) * 100);

/** Lo que el kardex dice que metieron a la bodega los lotes vigentes, más lo que se le cambió después. */
async function kardexDeLotes() {
  const [fila] = await comoPropietario<{ valor: string }>(
    `select coalesce(sum(m.costo_total + coalesce((select sum(v.costo_total + v.monto_a_resultados)
        from inventarios.movimientos v
       where v.movimiento_de_origen_id = m.id and v.tipo = 'valor' and v.vigente), 0)), 0)::text as valor
       from produccion.productos_de_orden p
       join produccion.ordenes o on o.id = p.orden_id and o.estado = 'terminada'
       join inventarios.movimientos m on m.id = p.movimiento_id and m.vigente
      where o.empresa_id = $1`,
    [e.cuenta.empresaId],
  );
  return centavos(fila!.valor);
}

beforeAll(async () => {
  ({ e } = await prepararLotes(entorno, 'rendimientodelotes'));
  const unidades = (await propietario().get('/api/inventarios/unidades')).cuerpo;
  const litro: string = unidades.find((u: { nombre: string }) => u.nombre === 'Litro').id;
  canal = await prepararDespiece(e, { salen: CANAL });
  await comprarBase(e, canal);
  deLaCanal = (await anotar(propietario(), loteDeVarios(e, canal))).orden.id;
  const salen = [
    { nombre: 'queso', precio: '22' },
    { nombre: 'crema', precio: '20' },
    { nombre: 'suero', precio: '0.20', clase: 'subproducto' as const, unidadId: litro },
  ];
  queseria = await prepararDespiece(e, { salen, tanda: '100', unidadId: litro, normal: '3.5' });
  await comprarBase(e, queseria, { cantidad: '100', costoTotal: '380.00' });
  const salieron = { queso: '28.5', crema: '6.5', suero: '83' };
  const leche = loteDeVarios(e, queseria, { usada: '100', salieron, cambios: { diferenciaConfirmada: true } });
  deLaLeche = (await anotar(propietario(), leche)).orden.id;
});

describe('rendimiento por lote, por receta y por producto', () => {
  it('la canal en libras contra lo normal y la leche en litros por libra, sin sumar lo uno con lo otro', async () => {
    const reporte = await ver();

    expect(reporte.filas).toMatchObject([
      {
        entro: '480',
        salio: '455',
        merma: '25',
        unidad: 'libras',
        resultado: 'Lo normal',
        real: '94.79',
        normal: '95',
        diferencia: '0.2 puntos menos',
      },
      {
        entro: '100',
        salio: null,
        merma: null,
        unidad: 'litros',
        resultado: 'Lo normal',
        real: '3.51',
        normal: '3.5',
        diferencia: 'usó 0.01 litros más por libra',
      },
    ]);
    expect(reporte.filas.map((f: Fila) => f.medida)).toEqual([
      '% aprovechado',
      'litros por libra de ' + (await queso()).toLowerCase(),
    ]);
    expect(reporte.filas.map((f: Fila) => [f.costo, f.venta])).toEqual([
      ['8640.00', '10895.00'],
      ['380.00', '773.60'],
    ]);
    expect(reporte.totales).toEqual({ costo: '9020.00', venta: '11668.60' });
    expect(seccion(reporte, 'recetas')).toMatchObject([
      { lotes: 1, entro: '480', salio: '455', real: '94.79', costo: '8640.00' },
      { lotes: 1, entro: '100', salio: null, real: '3.51', normal: '3.5', costo: '380.00' },
    ]);
  });

  it('dice qué recetas hay, filtra por una y lleva a la ficha de cada lote', async () => {
    const todo = await ver();
    const [primera] = todo.recetas.filter((r: { id: string }) => r.id);
    const respuesta = await propietario().get(`${REPORTES}/rendimiento?${PERIODO}&recetaId=${primera.id}`);

    expect(todo.recetas).toHaveLength(2);
    expect(todo.filas.map((f: Fila) => f.ordenId)).toEqual([deLaCanal, deLaLeche]);
    expect(respuesta.cuerpo.filas).toHaveLength(1);
    expect(respuesta.cuerpo.filas[0].receta).toBe(primera.nombre);
    expect(respuesta.cuerpo.recetas).toHaveLength(2);
    expect(respuesta.cuerpo.notas.join(' ')).toContain(`Solo los lotes de «${primera.nombre}»`);
  });

  it('cada producto sale en su unidad, con su promedio, y cuadra con el kardex y con la ficha del lote', async () => {
    const reporte = await ver();
    const salidas = seccion(reporte, 'salidas');
    const promedios = seccion(reporte, 'productos');

    expect(salidas).toHaveLength(9);
    expect(promedios.map((f) => f.rinde)).toContain('9.38');
    expect(promedios.map((f) => f.medida)).toContain('litros por libra');
    const total = salidas.reduce((suma, f) => suma + centavos(f.costo), 0);
    expect(total).toBe(await kardexDeLotes());
    const fichas = [await ficha(e, deLaCanal), await ficha(e, deLaLeche)];
    expect(total).toBe(fichas.reduce((suma, f) => suma + centavos(f.costos.costoActual), 0));
  });

  it('un cambio de costo puesto al día llega al reporte; antes, avisa que falta', async () => {
    await comprarAtrasado(e, canal.base, ['480', '12000.00']);
    const antes = await ver();

    await ponerAlDia(e);
    const despues = await ver();

    expect(antes.notas.join(' ')).toContain('por poner al día');
    expect(despues.notas.join(' ')).not.toContain('por poner al día');
    expect(centavos(despues.totales.costo)).toBe(await kardexDeLotes());
    expect(despues.filas[0].costo).toBe((await ficha(e, deLaCanal)).costos.costoActual);
  });
});

const queso = async () =>
  (
    await comoPropietario<{ nombre: string }>('select nombre from inventarios.articulos where id = $1', [
      queseria.ids.queso,
    ])
  )[0]!.nombre;

describe('lo que no cuenta, lo que no se ve y el Excel', () => {
  it('un lote anulado no sale; uno en que se perdió todo sale sin entrar en los promedios', async () => {
    await comprarBase(e, canal);
    const otro = (await anotar(propietario(), loteDeVarios(e, canal, { cambios: { diferenciaConfirmada: true } })))
      .orden;
    expect((await ver()).filas).toHaveLength(3);
    expect((await anular(propietario(), otro.id)).estado).toBe(200);
    const consumos = [{ renglonId: canal.renglonId, articuloId: canal.base, perdida: '480', causa: 'caso_fortuito' }];
    await anotar(propietario(), loteDeVarios(e, canal, { salieron: {}, cambios: { consumos } }));

    const reporte = await ver();

    expect(reporte.filas).toHaveLength(3);
    expect(reporte.filas.at(-1)).toMatchObject({ entro: '480', medida: 'Se perdió todo', real: null, costo: '0.00' });
    expect(seccion(reporte, 'recetas')).toHaveLength(2);
    expect(seccion(reporte, 'recetas')[0]).toMatchObject({ lotes: 1, entro: '480', real: '94.79' });
  });

  it('sin permiso de costos no viaja ningún monto, y quien no ve todas las bodegas ve solo lo suyo', async () => {
    const otra = await propietario().post('/api/inventarios/bodegas', { codigo: 'CF', nombre: 'Cuarto frío' });
    expect(otra.estado, JSON.stringify(otra.cuerpo)).toBe(201);
    const permisos = ['produccion.reportes.ver'];
    const sinCostos = await usuarioConBodegas(entorno, e, { nombres: 'Sara', permisos, bodegaIds: [e.bodegaId] });
    const ajeno = await usuarioConBodegas(entorno, e, { nombres: 'Toño', permisos, bodegaIds: [otra.cuerpo.id] });

    const cantidades = await ver('rendimiento', sinCostos);
    const vacio = await ver('rendimiento', ajeno);

    expect(cantidades.filas).toHaveLength(3);
    expect(JSON.stringify(cantidades)).not.toMatch(/"(costo|venta|unitario)"|Venta esperada|8640|10895|773\.60/);
    expect(cantidades.totales).toBeNull();
    expect(cantidades.notas[0]).toBe('PARCIAL: solo incluye lo de las bodegas que usted ve.');
    expect(vacio.filas).toEqual([]);
    expect(vacio.notas[0]).toContain('PARCIAL');
    expect((await sinCostos.get(`${REPORTES}/rendimiento/exportar?${PERIODO}`)).estado).toBe(403);
  });

  it('se exporta a Excel, y «Esperado contra real» ya cuenta los ingredientes de esos lotes', async () => {
    const excel = await propietario().get(`${REPORTES}/rendimiento/exportar?${PERIODO}`);
    const esperado = await ver('esperado-contra-real');

    expect(excel.estado).toBe(200);
    expect((await filasDeExcel(excel.cuerpo as Buffer)).length).toBeGreaterThan(3);
    expect(esperado.filas).toHaveLength(3);
    expect(esperado.filas.at(-1)).toMatchObject({ esperado: '0.00', real: '0.00' });
    expect(seccion(esperado, 'ingredientes')).toHaveLength(2);
  });
});

describe('un principal en unidad de empaque', () => {
  it('quitar o cambiar la conversión no tumba el reporte ni cambia lo anotado en la unidad de la receta', async () => {
    const unidades = (await propietario().get('/api/inventarios/unidades')).cuerpo;
    const idDe = (nombre: string): string => unidades.find((u: { nombre: string }) => u.nombre === nombre).id;
    const [litro, caja] = [idDe('Litro'), idDe('Caja')];
    const salen = [{ nombre: 'queso', precio: '22', empaque: { unidadId: caja, factor: '2' } }];
    const d = await prepararDespiece(e, { salen, tanda: '100', unidadId: litro, normal: '5' });
    await comprarBase(e, d, { cantidad: '200', costoTotal: '760.00' });
    const base = { usada: '100', cambios: { diferenciaConfirmada: true } };
    await anotar(propietario(), loteDeVarios(e, d, { ...base, salieron: { queso: '20' } }));
    const enLibras = loteDeVarios(e, d, { ...base, salieron: { queso: '40' } });
    const productos = [{ ...enLibras.productos[0]!, unidadId: e.unidades.libra }];
    await anotar(propietario(), { ...enLibras, productos });
    const suyos = async () => {
      const reporte = await ver();
      const filas = reporte.filas.filter((f: Fila) => String(f.medida).includes('por caja'));
      return { reales: filas.map((f: Fila) => f.real), notas: reporte.notas.join(' ') as string };
    };
    expect((await suyos()).reales).toEqual(['5', '5']);

    await ponerConversiones(e, d.ids.queso!, [{ unidadId: caja, factor: '2.5' }]);
    expect((await suyos()).reales).toEqual(['5', '6.25']);

    await ponerConversiones(e, d.ids.queso!, []);
    const sin = await suyos();
    expect(sin.reales).toEqual(['5', null]);
    expect(sin.notas).toContain('ya no tiene la conversión de Caja');
    const grupo = seccion(await ver(), 'recetas').find((f) => String(f.medida).includes('por caja'));
    expect(grupo).toMatchObject({ lotes: 2, entro: '200', real: '5', normal: '5' });
    expect((await propietario().get(`${REPORTES}/rendimiento/exportar?${PERIODO}`)).estado).toBe(200);
  });
});
