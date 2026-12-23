import { describe, expect, it } from 'vitest';
import { exigirRentaValida, type RentaEnEspecie } from './renta-en-especie.js';
import { avisoDeUnidadDistinta, revisarArticuloDeRenta } from './reglas-de-articulo-de-renta.js';
import { contrato, politica, renta as rentaPrevia } from './reglas-de-renta.soporte.js';
import { seDevengaUnaVezPorCiclo } from './reglas-de-renta-por-cosecha.js';

const renta = (cambios: Partial<RentaEnEspecie> = {}): RentaEnEspecie => ({
  contratoId: 'c1',
  mes: '2026-05-01',
  cantidad: '10',
  articuloId: 'maiz',
  valorUnitario: '250',
  arrendadorTerceroId: null,
  formaDeRenta: 'especie_cantidad',
  periodicidad: 'anual',
  porcentajeDeCosecha: null,
  unidad: 'quintal',
  unidadId: null,
  unaVezPorCiclo: false,
  ...cambios,
});

const porcentaje = { formaDeRenta: 'especie_porcentaje', porcentajeDeCosecha: '20' } as const;

describe('lo pactado que copia la renta', () => {
  it('el porcentaje y «por cosecha» exigen ciclo; una cantidad anual en la bolsa sí pasa', () => {
    expect(() => exigirRentaValida(renta(porcentaje), null)).toThrow('devénguela en el ciclo');
    expect(() => exigirRentaValida(renta({ periodicidad: 'por_cosecha' }), null)).toThrow('devénguela en el ciclo');
    expect(() => exigirRentaValida(renta(), null)).not.toThrow();
  });

  it.each([
    { formaDeRenta: null },
    { periodicidad: null },
    { unidad: null },
    { unidad: ' qq' },
    { porcentajeDeCosecha: '20' },
    { unaVezPorCiclo: true },
    { ...porcentaje, porcentajeDeCosecha: '101' },
  ])('rechaza %o', (cambios) => {
    expect(() => exigirRentaValida(renta(cambios), 'ciclo-a')).toThrow();
  });

  it('la marca solo va en porcentaje, a la cosecha y sin cosechas', () => {
    const enPorcentaje = contrato({ formaDeRenta: 'especie_porcentaje' });
    const mensual = politica({ porcentaje: 'estimado_mensual_con_ajuste' });

    expect(seDevengaUnaVezPorCiclo(enPorcentaje, { politica: politica(), conCosecha: false })).toBe(true);
    expect(seDevengaUnaVezPorCiclo(enPorcentaje, { politica: politica(), conCosecha: true })).toBe(false);
    expect(seDevengaUnaVezPorCiclo(enPorcentaje, { politica: mensual, conCosecha: false })).toBe(false);
    expect(seDevengaUnaVezPorCiclo(contrato(), { politica: politica(), conCosecha: false })).toBe(false);
  });
});

describe('el artículo contra el del contrato', () => {
  const revisar = (entrada: { articuloId: string; ultima?: string; confirmado?: boolean; bloquear?: boolean }) =>
    revisarArticuloDeRenta(
      {
        politica: politica({ articuloDistinto: entrada.bloquear ? 'bloquear' : 'avisar' }),
        rentas: entrada.ultima ? [rentaPrevia({ articuloId: entrada.ultima })] : [],
        articuloId: entrada.articuloId,
        delContrato: 'maiz',
      },
      entrada.confirmado === true,
    );

  it('el mismo pasa; otro pide confirmar o se rechaza', () => {
    expect(revisar({ articuloId: 'maiz', ultima: 'silo', bloquear: true })).toEqual([]);
    expect(() => revisar({ articuloId: 'silo' })).toThrow('confirme que es el producto');
    expect(revisar({ articuloId: 'silo', confirmado: true })[0]?.mensaje).toContain('quedó confirmado');
    expect(() => revisar({ articuloId: 'silo', bloquear: true })).toThrow('no es el del contrato y la empresa');
  });

  it('si es el de la última renta solo avisa, salvo que la empresa lo bloquee', () => {
    expect(revisar({ articuloId: 'silo', ultima: 'silo' })[0]?.mensaje).toContain('el mismo de la última renta');
    expect(() => revisar({ articuloId: 'silo', ultima: 'silo', bloquear: true })).toThrow();
  });

  it('la unidad se compara por su identificador cuando el contrato la tiene', () => {
    const unidad = { id: 'u1', nombre: 'Quintal', simbolo: 'qq' };

    expect(avisoDeUnidadDistinta(contrato({ unidadDeEspecie: 'quintales', unidadDeEspecieId: 'u1' }), unidad)).toEqual(
      [],
    );
    expect(avisoDeUnidadDistinta(contrato({ unidadDeEspecieId: 'u2' }), unidad)).toHaveLength(1);
    expect(avisoDeUnidadDistinta(contrato({ unidadDeEspecie: 'quintales' }), unidad)).toHaveLength(1);
  });
});
