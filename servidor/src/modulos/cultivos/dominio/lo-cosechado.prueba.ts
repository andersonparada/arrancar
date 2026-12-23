import { describe, expect, it } from 'vitest';
import { cosechadoPorArticulo, ultimaCosecha, type RenglonCosechado } from './lo-cosechado.js';

const renglon = (cambios: Partial<RenglonCosechado> = {}): RenglonCosechado => ({
  ...{ articuloId: 'maiz', papel: 'coproducto', fecha: '2026-06-15', cantidad: '10.0000' },
  ...cambios,
});

describe('lo cosechado del ciclo', () => {
  it('suma por artículo y día, y la última es la de cualquiera', () => {
    const cosechado = cosechadoPorArticulo([
      renglon(),
      renglon({ papel: 'principal', cantidad: '2.5000' }),
      renglon({ articuloId: 'frijol', fecha: '2026-08-15' }),
    ]);

    expect(cosechado.get('maiz')).toEqual({ papel: 'principal', dias: [{ fecha: '2026-06-15', cantidad: '12.5000' }] });
    expect(ultimaCosecha(cosechado)).toBe('2026-08-15');
    expect(ultimaCosecha(cosechadoPorArticulo([]))).toBeNull();
  });

  it('es subproducto solo si todos sus renglones lo son', () => {
    const sub = renglon({ papel: 'subproducto' });

    expect(cosechadoPorArticulo([sub]).get('maiz')?.papel).toBe('subproducto');
    expect(cosechadoPorArticulo([sub, renglon()]).get('maiz')?.papel).toBe('coproducto');
  });
});
