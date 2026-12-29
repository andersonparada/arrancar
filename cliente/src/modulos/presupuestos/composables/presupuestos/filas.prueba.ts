import { describe, expect, it } from 'vitest';
import { accionDeCelda } from './celda';
import { filasDe, seccionesDe, detalleDeFila } from './filas';
import { renglonDePrueba as r } from './renglon.soporte';

describe('filas y secciones', () => {
  it('dos renglones iguales en el mismo mes quedan en líneas distintas', () => {
    const filas = filasDe([r({ id: 'a' }), r({ id: 'b' }), r({ id: 'c', mes: '2027-02-01' })]);

    expect(filas).toHaveLength(2);
    expect(Object.keys(filas[0]!.celdas)).toHaveLength(2);
  });

  it('gastos y compras no se suman entre sí', () => {
    const secciones = seccionesDe([
      r({ id: 'a', montoVigente: '0.10' }),
      r({ id: 'b', rubroId: 'abono', rubroNombre: 'Abono', mide: 'compra', montoVigente: '0.20' }),
    ]);

    expect(secciones.map((s) => [s.mide, s.total])).toEqual([
      ['gasto', '0.10'],
      ['compra', '0.20'],
    ]);
  });

  it('cada casilla pide crear, cambiar, quitar o nada', () => {
    const [fila] = filasDe([r()]);

    expect(accionDeCelda(fila!, '2027-01-01', '500').tipo).toBe('nada');
    expect(accionDeCelda(fila!, '2027-01-01', '600')).toMatchObject({ tipo: 'cambiar', renglonId: 'r1' });
    expect(accionDeCelda(fila!, '2027-01-01', '')).toEqual({ tipo: 'quitar', renglonId: 'r1' });
    expect(accionDeCelda(fila!, '2027-02-01', '70')).toMatchObject({ tipo: 'crear', datos: { monto: '70' } });
    expect(accionDeCelda(fila!, '2027-02-01', '  ').tipo).toBe('nada');
  });
});

describe('lo agregado después de aprobar', () => {
  it('se distingue de la línea de siempre', () => {
    const agregado = r({ id: 'n', monto: '0.00', montoVigente: '100.00', descripcion: 'poste' });
    const siempre = r({ id: 'v', monto: '100.00', montoVigente: '100.00' });

    expect(filasDe([agregado, siempre]).map(detalleDeFila)).toEqual(['', 'poste · Agregado después de aprobar']);
  });
});
