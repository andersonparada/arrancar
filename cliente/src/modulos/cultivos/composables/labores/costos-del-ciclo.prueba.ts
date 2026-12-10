import { describe, expect, it } from 'vitest';
import type { CostoDelCiclo } from '../../servicios/labores.api';
import { aCentavosDeTexto, centavosATexto, nombreDeOrigen, totalesPorOrigen } from './costos-del-ciclo';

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
