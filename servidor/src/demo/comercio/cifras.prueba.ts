import { describe, expect, it } from 'vitest';
import { calendarioDeLaDemo, jornadaDe } from '../calendario.js';
import { cifrasDelComercio, MARGENES_ESCRITOS, margenesPorProducto } from './cifras.js';
import { ARTICULOS, FIESTAS_DEL_COMERCIO, TOPE_DEL_COBRO_DIRECTO } from './datos.js';
import { diasDeDeposito, historiaDelComercio } from './historia.js';
import { planDelComercio } from './plan.js';
import { ventasDelMes } from './ventas-del-mes.js';

const planDe = (dia: string) => planDelComercio(calendarioDeLaDemo(dia, dia));
const plan = planDe('2027-01-04');

describe('las tablas del comercio', () => {
  it('dan las cifras del punto 7, mes por mes', () => {
    const cifras = cifrasDelComercio();
    const columna = (clave: keyof (typeof cifras)[number]) => cifras.map((mes) => mes[clave] / 100);
    expect(columna('contado')).toEqual([16500, 16500, 24750, 33000]);
    expect(columna('credito')).toEqual([7800, 7800, 11700, 15600]);
    expect(columna('compra')).toEqual([20048, 30072, 40096, 20048]);
    expect(columna('existencia')).toEqual([17900, 26850, 35800, 17900]);
    expect(columna('porCobrar')).toEqual([16760, 16760, 20660, 24560]);
    expect(columna('porPagar')).toEqual([20048, 30072, 40096, 20048]);
    expect(columna('bancoMasGuardado')).toEqual([58135.72, 57463.44, 55017.16, 46296.88]);
  });

  it('dan el margen de cada producto, con el IVA redondeado línea por línea', () => {
    const margenes = [...margenesPorProducto(plan).values()];
    const total = (clave: 'cobrado' | 'sinIva' | 'costo') => margenes.reduce((suma, m) => suma + m[clave], 0) / 100;
    expect([total('cobrado'), total('sinIva'), total('costo')]).toEqual([133650, 119330.44, 98450]);
  });

  it('las líneas de la carga dan los seis márgenes escritos', () => {
    const calculados = [...margenesPorProducto(plan)].map(([nombre, m]) => [nombre, m.sinIva - m.costo]);
    expect(Object.fromEntries(calculados)).toEqual(MARGENES_ESCRITOS);
  });

  it('las ventas de cada mes suman sus unidades y ninguna de contado pasa del tope', () => {
    for (const mes of plan.meses) {
      const ventas = ventasDelMes(mes);
      expect(ventas).toHaveLength(24);
      const contado = ventas.filter((venta) => venta.condicion === 'contado');
      expect(Math.max(...contado.map((venta) => venta.total))).toBeLessThanOrEqual(TOPE_DEL_COBRO_DIRECTO);
      const factor = [1, 1, 1.5, 2][mes.posicion]!;
      for (const { codigo, unidadesAlMes } of ARTICULOS) {
        const lineas = ventas.flatMap((venta) => venta.lineas).filter((linea) => linea.codigo === codigo);
        expect(lineas.reduce((suma, linea) => suma + linea.cantidad, 0)).toBe(unidadesAlMes * factor);
      }
    }
  });
});

describe('el calendario del comercio', () => {
  it.each(['2027-01-04', '2027-01-19', '2026-12-21'])('con --dia %s no hay hechos en día cerrado ni después', (dia) => {
    const fechas = historiaDelComercio(planDe(dia)).map((hecho) => hecho.fecha);
    expect(fechas.filter((fecha) => jornadaDe(fecha, FIESTAS_DEL_COMERCIO) !== 'completa')).toEqual([]);
    expect(fechas.filter((fecha) => fecha > dia)).toEqual([]);
    expect(fechas).toEqual([...fechas].sort());
  });

  it.each([
    ['2027-01-13', null],
    ['2027-01-18', null],
    ['2027-01-19', '2027-01-19'],
  ])('con --dia %s las cuotas de diciembre se pagan en %s', (dia, fecha) => {
    expect(planDe(dia).cuotasDeEnero).toBe(fecha);
  });

  it('deposita una vez por semana y deja guardado el efectivo del último día', () => {
    const depositos = diasDeDeposito(plan);
    const abiertos = plan.meses.flatMap((mes) => mes.dias);
    expect(depositos).not.toContain(abiertos.at(-1));
    expect(depositos.at(-1)).toBe(abiertos.at(-2));
    expect(depositos.length).toBeGreaterThanOrEqual(17);
  });
});
