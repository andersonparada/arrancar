import { describe, expect, it } from 'vitest';
import type { Descuento } from '../../servicios/descuentos.tipos';
import { tieneOtraOrden } from './aviso-de-otra-orden';

const descuento = (clase: string, estado: string) => ({ clase, estado }) as unknown as Descuento;

describe('el aviso de otra orden', () => {
  it('solo cuenta los embargos vigentes', () => {
    expect(tieneOtraOrden([descuento('embargo_comun', 'vigente')])).toBe(true);
    expect(tieneOtraOrden([descuento('embargo_comun', 'terminado'), descuento('anticipo', 'vigente')])).toBe(false);
  });
});
