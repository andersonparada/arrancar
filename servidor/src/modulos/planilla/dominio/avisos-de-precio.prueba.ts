import { describe, expect, it } from 'vitest';
import { avisoDelMinimo, type PrecioContraElMinimo } from './avisos-de-precio.js';

const datos = (cambios: Partial<PrecioContraElMinimo>): PrecioContraElMinimo => ({
  forma: 'destajo',
  unidad: 'caja',
  seSumaAlDia: false,
  precio: '12.0000',
  minimoDiario: '126.36',
  ...cambios,
});

describe('el precio frente al mínimo del día', () => {
  it('a destajo dice cuántas unidades hacen falta', () => {
    expect(avisoDelMinimo(datos({}))?.mensaje).toBe(
      'Con este precio hacen falta 11 cajas para llegar al mínimo del día (Q126.36 ÷ Q12.00).',
    );
  });

  it('por día y por hora avisa solo si no alcanza', () => {
    const porDia = { forma: 'dia', unidad: null } as const;
    const porHora = { forma: 'hora', unidad: null } as const;
    expect(avisoDelMinimo(datos({ ...porDia, precio: '126.35' }))?.codigo).toBe('precio_bajo_el_minimo');
    expect(avisoDelMinimo(datos({ ...porDia, precio: '126.36' }))).toBeNull();
    expect(avisoDelMinimo(datos({ ...porHora, precio: '15.7950' }))).toBeNull();
    expect(avisoDelMinimo(datos({ ...porHora, precio: '15.7949' }))?.codigo).toBe('precio_bajo_el_minimo');
  });

  it('por hora dice la cuenta de las 8 horas y lo que hace falta, al centavo hacia arriba', () => {
    expect(avisoDelMinimo(datos({ forma: 'hora', unidad: null, precio: '15.0000' }))?.mensaje).toBe(
      'Q15.00 por hora son Q120.00 en 8 horas; el mínimo del día es Q126.36: hacen falta Q15.80 por hora.',
    );
  });

  it('lo que se suma al jornal no se compara', () => {
    expect(avisoDelMinimo(datos({ seSumaAlDia: true }))).toBeNull();
  });
});
