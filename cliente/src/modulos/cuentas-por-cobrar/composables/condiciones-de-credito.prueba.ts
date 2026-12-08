import { describe, expect, it } from 'vitest';
import {
  cambioDeCondiciones,
  edicionDesdeCondiciones,
  erroresDeCondiciones,
  textoDelPlazo,
} from './condiciones-de-credito';

const condiciones = { clienteId: 'c', diasDeCredito: null, limiteDeCredito: null, mesesPorOmision: 1 };

describe('condiciones de crédito', () => {
  it('el plazo se lee como persona', () => {
    expect(textoDelPlazo(condiciones)).toBe('Un mes (plazo por omisión de la empresa)');
    expect(textoDelPlazo({ ...condiciones, mesesPorOmision: 0 })).toMatch(/^De contado/);
    expect(textoDelPlazo({ ...condiciones, diasDeCredito: 0 })).toBe('De contado');
    expect(textoDelPlazo({ ...condiciones, diasDeCredito: 1 })).toBe('1 día');
    expect(textoDelPlazo({ ...condiciones, diasDeCredito: 45 })).toBe('45 días');
  });

  it('abre la ventana con lo guardado', () => {
    expect(edicionDesdeCondiciones({ ...condiciones, diasDeCredito: 30, limiteDeCredito: '5000.00' })).toEqual({
      abierta: true,
      diasDeCredito: '30',
      limiteDeCredito: '5000.00',
    });
  });

  it('vacío vuelve al plazo por omisión y quita el límite; cero es de contado', () => {
    const base = { abierta: true, diasDeCredito: '', limiteDeCredito: '' };
    expect(cambioDeCondiciones(base)).toEqual({ diasDeCredito: null, limiteDeCredito: null });
    expect(cambioDeCondiciones({ ...base, diasDeCredito: '0', limiteDeCredito: ' 100.5 ' })).toEqual({
      diasDeCredito: 0,
      limiteDeCredito: '100.5',
    });
  });

  it('dice cómo corregir los días y el límite', () => {
    const base = { abierta: true, diasDeCredito: '', limiteDeCredito: '' };
    expect(erroresDeCondiciones(base)).toEqual({});
    expect(erroresDeCondiciones({ ...base, diasDeCredito: '1.5' }).diasDeCredito).toMatch(/número entero/);
    expect(erroresDeCondiciones({ ...base, diasDeCredito: '99999' }).diasDeCredito).toMatch(/0 a 3650/);
    expect(erroresDeCondiciones({ ...base, limiteDeCredito: 'mucho' }).limiteDeCredito).toMatch(/monto positivo/);
    expect(erroresDeCondiciones({ ...base, limiteDeCredito: '-5' }).limiteDeCredito).toMatch(/monto positivo/);
  });
});
