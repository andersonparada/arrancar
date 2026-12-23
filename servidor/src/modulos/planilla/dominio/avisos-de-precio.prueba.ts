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

  it('lo que se suma al jornal no se compara', () => {
    expect(avisoDelMinimo(datos({ seSumaAlDia: true }))).toBeNull();
  });
});
