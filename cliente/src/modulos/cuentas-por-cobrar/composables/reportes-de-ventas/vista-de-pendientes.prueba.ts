import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { EfectivoSinDepositar } from '../../servicios/tipos-de-depositos';
import { vistaDePendientes } from './vista-de-pendientes';

const cero = { cantidad: 0, total: '0.00' };
const reporte = (ventasYOtros: string): EfectivoSinDepositar => ({
  hoy: '2026-12-24',
  recibos: [],
  total: '0.00',
  porTramo: { hasta_2_dias: cero, de_3_a_7_dias: cero, de_8_a_30_dias: cero, mas_de_30_dias: cero },
  ventasYOtros,
  sinSalirEn30Dias: '0.00',
});

describe('efectivo sin depositar sin recibos pendientes', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('con ventas de contado guardadas no dice que ya se llevó todo al banco', () => {
    const { sinDatos } = vistaDePendientes(reporte('9900.00'));

    expect(sinDatos?.titulo).toBe('No hay recibos por depositar');
    expect(sinDatos?.descripcion).toContain('9,900.00');
    expect(sinDatos?.descripcion).not.toContain('ya se llevó al banco');
  });

  it('en negativo no dice que todo se llevó al banco', () => {
    const { sinDatos } = vistaDePendientes(reporte('-150.00'));

    expect(sinDatos?.descripcion).toContain('en negativo');
    expect(sinDatos?.descripcion).not.toContain('ya se llevó al banco');
  });

  it('muestra la antigüedad estimada de las ventas y lo que no la tiene, aunque no haya recibos', () => {
    const vista = vistaDePendientes({
      ...reporte('150.00'),
      ventasYOtrosPorTramo: {
        hasta_2_dias: '100.00',
        de_3_a_7_dias: '0.00',
        de_8_a_30_dias: '0.00',
        mas_de_30_dias: '0.00',
      },
      ventasYOtrosSinTramo: '50.00',
    });
    const filas = vista.secciones[0]!.tabla.secciones[0]!.filas;

    expect(filas[0]!.celdas['ventas']).toBe('100.00');
    expect(filas.at(-1)!.celdas).toMatchObject({ tramo: 'Sin antigüedad', ventas: '50.00' });
    expect(vista.avisos[0]).toContain('150.00');
  });

  it('sin nada guardado lo dice', () => {
    expect(vistaDePendientes(reporte('0.00')).sinDatos?.titulo).toBe('No hay efectivo por depositar');
  });
});
