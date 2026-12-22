import { describe, expect, it } from 'vitest';
import { textoDelReparto } from './reparto-por-fuente';

const formato = (monto: string) => `Q${monto}`;
const reparto = (cambios: Partial<Record<'salarial' | 'indemnizacion' | 'aguinaldo' | 'bono14', string>>) => ({
  repartoPorFuente: { salarial: '0.00', indemnizacion: '0.00', aguinaldo: '0.00', bono14: '0.00', ...cambios },
});

describe('texto del reparto de un embargo por fuente', () => {
  it('con más de una fuente las nombra, de la indemnización primero', () => {
    expect(textoDelReparto(reparto({ salarial: '300.00', indemnizacion: '500.00' }), formato)).toBe(
      'De la indemnización Q500.00 · Del salario Q300.00',
    );
  });

  it('con una sola fuente no dice nada', () => {
    expect(textoDelReparto(reparto({ salarial: '300.00' }), formato)).toBeNull();
  });

  it('sin reparto (línea común o ajustada a mano) no dice nada', () => {
    expect(textoDelReparto({ repartoPorFuente: null }, formato)).toBeNull();
    expect(textoDelReparto({}, formato)).toBeNull();
  });
});
