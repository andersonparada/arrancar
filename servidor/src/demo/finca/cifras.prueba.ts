/** Las tablas de la finca (puntos 6 y 18 del diseño) y sus fechas, sin base de datos. */
import { describe, expect, it } from 'vitest';
import { diaDeLaSemana } from '../../modulos/core/calendario/dominio/fecha-iso.js';
import { calendarioDeLaDemo, FIESTAS_DE_LA_FINCA, jornadaDe } from '../calendario.js';
import { cuotasPorMes, jornalesDe, netosPorQuincena, prestaciones } from './cifras-de-temporada.js';
import { diasDeCuadrilla } from './dias.js';
import { historiaDeLaFinca, ventasDeLaFinca } from './historia.js';
import { impuestosPorPagar } from './mercado.js';
import { planDeLaFinca } from './plan.js';
import { cortesDe } from './ventas-plan.js';

const planDe = (dia: string) => planDeLaFinca(calendarioDeLaDemo(dia, dia));
const plan = planDe('2027-01-04');
const sumar = (pagos: { monto: number }[]) => pagos.reduce((suma, { monto }) => suma + monto, 0);

describe('las tablas de la finca', () => {
  it('pagan 360 jornales de temporada con las cifras del punto 18', () => {
    expect(jornalesDe()).toBe(360);
    expect(sumar(netosPorQuincena())).toBe(5_466_145);
    expect(sumar(cuotasPorMes())).toBe(833_261);
    expect(prestaciones().map(({ monto }) => monto)).toEqual([104_489, 1_537_842]);
  });

  it('venden 170,600.00, con 1,320 cajas de papaya en 17 cortes', () => {
    expect(sumar(ventasDeLaFinca(plan).map(({ total }) => ({ monto: total })))).toBe(17_060_000);
    expect(cortesDe(plan)).toHaveLength(17);
    expect(cortesDe(plan).reduce((suma, { cajas }) => suma + cajas, 0)).toBe(1_320);
  });

  it('pagan el 5 % de septiembre a noviembre y nunca el de diciembre', () => {
    const pagos = impuestosPorPagar(plan, ventasDeLaFinca(plan));
    expect(pagos.map(({ monto }) => monto)).toEqual([49_500, 195_750, 421_250]);
  });

  it('nadie trabaja en domingo, en asueto ni en la fiesta de Zacapa, y el 24 y el 31 son de medio día', () => {
    const dias = diasDeCuadrilla(plan);
    for (const { fecha, medioDia } of dias) {
      expect(diaDeLaSemana(fecha)).not.toBe(0);
      expect(jornadaDe(fecha, FIESTAS_DE_LA_FINCA)).toBe(medioDia ? 'medio_dia' : 'completa');
    }
    expect(dias.map(({ fecha }) => fecha)).not.toContain('2026-12-08');
  });

  it('cortan la papaya las mismas cuatro personas, con 23, 23, 22 y 22 cajas', () => {
    const cortes = diasDeCuadrilla(plan).flatMap(({ tarjetas }) => tarjetas.filter(({ cantidades }) => cantidades));
    expect(cortes.length).toBeGreaterThan(0);
    for (const { personas, cantidades } of cortes) {
      expect(personas).toEqual([0, 1, 2, 3]);
      expect(cantidades).toEqual([23, 23, 22, 22]);
    }
  });

  it.each(['2026-12-21', '2027-01-04', '2027-01-15'])('con --dia %s no carga nada posterior y va en orden', (dia) => {
    const fechas = historiaDeLaFinca(planDe(dia)).map(({ fecha }) => fecha);
    expect(fechas.filter((fecha) => fecha > dia)).toEqual([]);
    expect(fechas).toEqual([...fechas].sort((a, b) => a.localeCompare(b)));
  });
});
