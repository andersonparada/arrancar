import { describe, expect, it } from 'vitest';
import { avisoDeUmbral, avisosDeUmbral, type RenglonParaElUmbral } from './aviso-de-umbral.js';

const renglon = (cambios: Partial<RenglonParaElUmbral> = {}): RenglonParaElUmbral => ({
  articuloNombre: 'Motor de reserva',
  tipoDeInventario: 'repuestos',
  costoTotal: 120_000n,
  cantidadEscrita: 20_000n,
  ...cambios,
});

describe('aviso del umbral de capitalización', () => {
  it('avisa con el costo por unidad cuando un repuesto pasa del umbral', () => {
    const aviso = avisoDeUmbral(renglon(), 50_000);

    expect(aviso).toContain('«Motor de reserva» cuesta Q 600.00 por unidad');
    expect(aviso).toContain('(Q 500.00)');
    expect(aviso).toContain('NIIF 17.5');
  });

  it('avisa también en los suministros y toma la cantidad en la unidad en que se escribió', () => {
    const aviso = avisoDeUmbral(renglon({ tipoDeInventario: 'suministros', cantidadEscrita: 5_000n }), 50_000);

    expect(aviso).toContain('Q 2400.00 por unidad');
  });

  it('no avisa si el costo por unidad es igual o menor que el umbral', () => {
    expect(avisoDeUmbral(renglon({ costoTotal: 100_000n }), 50_000)).toBeNull();
    expect(avisoDeUmbral(renglon({ costoTotal: 99_999n }), 50_000)).toBeNull();
  });

  it('no avisa sin umbral, con otro tipo de inventario ni con cantidad cero', () => {
    expect(avisoDeUmbral(renglon(), null)).toBeNull();
    expect(avisoDeUmbral(renglon(), 0)).toBeNull();
    expect(avisoDeUmbral(renglon({ tipoDeInventario: 'mercaderia' }), 50_000)).toBeNull();
    expect(avisoDeUmbral(renglon({ cantidadEscrita: 0n }), 50_000)).toBeNull();
    expect(avisoDeUmbral(renglon({ cantidadEscrita: null }), 50_000)).toBeNull();
  });

  it('no repite el aviso de un mismo artículo', () => {
    const avisos = avisosDeUmbral([renglon(), renglon(), renglon({ articuloNombre: 'Otro motor' })], 50_000);

    expect(avisos).toHaveLength(2);
  });
});
