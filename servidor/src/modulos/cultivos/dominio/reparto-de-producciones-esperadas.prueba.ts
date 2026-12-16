import { describe, expect, it } from 'vitest';
import { repartirProduccionesEsperadas } from './reparto-de-producciones-esperadas.js';

const frijol = { articuloId: 'frijol', cantidad: '20.0000' };

describe('repartirProduccionesEsperadas', () => {
  it('reparte cada coproducto en la proporción del área que pasa y el origen conserva el resto', () => {
    const repartidas = repartirProduccionesEsperadas([frijol], {
      trasladadaCentesimas: 500,
      delOrigenCentesimas: 2000,
    });

    expect(repartidas.nuevo).toEqual([{ articuloId: 'frijol', cantidad: '5.0000' }]);
    expect(repartidas.origen).toEqual([{ articuloId: 'frijol', cantidad: '15.0000' }]);
  });

  it('las dos partes suman lo anotado, con redondeo de mitad hacia arriba a cuatro decimales', () => {
    const repartidas = repartirProduccionesEsperadas([{ articuloId: 'frijol', cantidad: '1.0000' }], {
      trasladadaCentesimas: 1,
      delOrigenCentesimas: 3,
    });

    expect(repartidas.nuevo[0]!.cantidad).toBe('0.3333');
    expect(repartidas.origen[0]!.cantidad).toBe('0.6667');
  });

  it('lo que quedaría en cero no se anota', () => {
    const repartidas = repartirProduccionesEsperadas([{ articuloId: 'frijol', cantidad: '0.0001' }], {
      trasladadaCentesimas: 1,
      delOrigenCentesimas: 4,
    });

    expect(repartidas.nuevo).toEqual([]);
    expect(repartidas.origen).toEqual([{ articuloId: 'frijol', cantidad: '0.0001' }]);
  });

  it('sin producciones no hay nada que repartir', () => {
    expect(repartirProduccionesEsperadas([], { trasladadaCentesimas: 1, delOrigenCentesimas: 2 })).toEqual({
      origen: [],
      nuevo: [],
    });
  });
});
