import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { CostoDelCiclo } from '../../servicios/labores.api';
import {
  aCentavosDeTexto,
  centavosATexto,
  cifrasDeLoGastado,
  nombreDeOrigen,
  totalesPorOrigen,
  textoDeLaVariacion,
} from './costos-del-ciclo';

const fila = (origen: string, monto: string): CostoDelCiclo => ({
  id: `${origen}-${monto}`,
  fecha: '2026-12-01',
  origen,
  rubroNombre: null,
  monto,
  esReversa: monto.startsWith('-'),
});

describe('costos del ciclo', () => {
  it('pasa el texto a centavos enteros, con o sin signo y con uno o dos decimales', () => {
    expect(aCentavosDeTexto('12.50')).toBe(1250);
    expect(aCentavosDeTexto('-0.05')).toBe(-5);
    expect(aCentavosDeTexto('7')).toBe(700);
    expect(aCentavosDeTexto('3.5')).toBe(350);
  });

  it('vuelve los centavos a texto de dos decimales', () => {
    expect(centavosATexto(1250)).toBe('12.50');
    expect(centavosATexto(-5)).toBe('-0.05');
  });

  it('suma por origen sin errores de redondeo y descuenta las reversas', () => {
    const totales = totalesPorOrigen([fila('jornales', '0.10'), fila('insumos', '5.00'), fila('jornales', '0.20')]);
    expect(totales).toEqual([
      { origen: 'jornales', nombre: 'Jornales', total: '0.30' },
      { origen: 'insumos', nombre: 'Insumos', total: '5.00' },
    ]);
    expect(totalesPorOrigen([fila('jornales', '100.00'), fila('jornales', '-100.00')])[0]?.total).toBe('0.00');
  });

  it('muestra tal cual un origen que no conoce', () => {
    expect(nombreDeOrigen('algo_nuevo')).toBe('algo_nuevo');
  });
});

describe('cifrasDeLoGastado', () => {
  const costos = (pasoABodega: string, quedaEnElCiclo: string) => ({
    cicloId: 'c',
    costoReal: '100.00',
    pasoABodega,
    quedaEnElCiclo,
    filas: [],
  });

  it('sin salidas no agrega cifras: basta lo gastado', () => {
    expect(cifrasDeLoGastado(costos('0.00', '100.00'))).toEqual([]);
  });

  it('rotula lo gastado, lo que pasó a bodega y lo que queda', () => {
    expect(cifrasDeLoGastado(costos('60.00', '40.00')).map((c) => [c.nombre, c.monto])).toEqual([
      ['Gastado', '100.00'],
      ['Pasó a bodega', '60.00'],
      ['Queda en la siembra', '40.00'],
    ]);
  });

  it('lo que salió por otra causa va aparte, para que la cuenta cierre', () => {
    expect(cifrasDeLoGastado(costos('60.00', '30.00'))[2]).toEqual({
      nombre: 'Traslados, pérdidas y cierre',
      monto: '-10.00',
    });
  });
});

describe('la mano de obra en variación', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('dice si llegó o si se anuló, sin signo', () => {
    expect(textoDeLaVariacion('150.00')).toContain('Llegaron Q');
    expect(textoDeLaVariacion('-150.00')).toContain('siguen sumados en su costo');
    expect(textoDeLaVariacion('-150.00')).not.toContain('-');
  });
});

describe('el nombre de cada origen del costo', () => {
  it('ningún origen del cierre sale con su código interno', () => {
    for (const origen of ['deterioro_del_ciclo', 'ajuste_de_renta']) expect(nombreDeOrigen(origen)).not.toBe(origen);
  });
});
