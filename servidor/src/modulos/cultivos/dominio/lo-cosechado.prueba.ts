import { describe, expect, it } from 'vitest';
import { cosechadoPorArticulo, cosechasQueCuentan, ultimaCosecha, type RenglonCosechado } from './lo-cosechado.js';

const renglon = (cambios: Partial<RenglonCosechado> = {}): RenglonCosechado => ({
  ...{ articuloId: 'maiz', papel: 'coproducto', fecha: '2026-06-15', cantidad: '10.0000' },
  parcelaId: null,
  ...cambios,
});

describe('lo cosechado del ciclo', () => {
  it('suma por artículo y día, y la última es la de cualquiera', () => {
    const cosechado = cosechadoPorArticulo([
      renglon(),
      renglon({ papel: 'principal', cantidad: '2.5000' }),
      renglon({ articuloId: 'frijol', fecha: '2026-08-15' }),
    ]);

    expect(cosechado.get('maiz')).toEqual({
      papel: 'principal',
      dias: [{ fecha: '2026-06-15', parcelaId: null, cantidad: '12.5000' }],
    });
    expect(ultimaCosecha(cosechado)).toBe('2026-08-15');
    expect(ultimaCosecha(cosechadoPorArticulo([]))).toBeNull();
  });

  it('no junta lo de parcelas distintas del mismo día', () => {
    const cosechado = cosechadoPorArticulo([renglon({ parcelaId: 'b' }), renglon({ parcelaId: 'a' }), renglon()]);

    expect(cosechado.get('maiz')?.dias.map(({ parcelaId }) => parcelaId)).toEqual([null, 'a', 'b']);
  });

  it('para saber si hubo cosecha cuentan todos menos los subproductos, salvo el del contrato', () => {
    const cosechado = cosechadoPorArticulo([
      renglon(),
      renglon({ articuloId: 'tuza', papel: 'subproducto', fecha: '2026-07-01' }),
    ]);

    expect(cosechasQueCuentan(cosechado, null)).toHaveLength(1);
    expect(cosechasQueCuentan(cosechado, 'tuza')).toHaveLength(2);
  });

  it('es subproducto solo si todos sus renglones lo son', () => {
    const sub = renglon({ papel: 'subproducto' });

    expect(cosechadoPorArticulo([sub]).get('maiz')?.papel).toBe('subproducto');
    expect(cosechadoPorArticulo([sub, renglon()]).get('maiz')?.papel).toBe('coproducto');
  });
});
