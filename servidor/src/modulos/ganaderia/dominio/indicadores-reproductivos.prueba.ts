import { describe, expect, it } from 'vitest';
import {
  diasAbiertos,
  duracionDeLaLactancia,
  edadAlPrimerParto,
  indicadoresDeLaHembra,
  intervaloEntrePartos,
  natalidad,
  serviciosPorConcepcion,
  type HistoriaReproductiva,
} from './indicadores-reproductivos.js';

const historia: HistoriaReproductiva = {
  fechaDeNacimiento: '2022-01-15',
  partos: ['2024-02-01', '2025-03-01'],
  servicios: ['2024-05-01', '2024-06-01', '2025-06-01'],
  diagnosticos: [
    { fecha: '2024-07-01', resultado: 'prenada', diasDeGestacion: 45 },
    { fecha: '2025-08-01', resultado: 'vacia', diasDeGestacion: null },
  ],
  ultimaLactancia: { desde: '2025-03-01', hasta: null },
  hoy: '2025-09-01',
};

describe('diasAbiertos', () => {
  it('cuenta desde el último parto hasta hoy si no hay preñez confirmada después', () => {
    expect(diasAbiertos(historia)).toBe(184);
  });

  it('cuenta hasta la concepción cuando la siguiente preñez ya se confirmó', () => {
    const preñada = {
      ...historia,
      diagnosticos: [{ fecha: '2025-05-01', resultado: 'prenada' as const, diasDeGestacion: 30 }],
    };

    expect(diasAbiertos(preñada)).toBe(31);
  });

  it('es nulo si nunca ha parido', () => {
    expect(diasAbiertos({ ...historia, partos: [] })).toBeNull();
  });
});

describe('intervaloEntrePartos', () => {
  it('promedia los días entre partos consecutivos', () => {
    expect(intervaloEntrePartos(['2024-02-01', '2025-03-01', '2026-03-01'])).toBe(380);
  });

  it('es nulo con menos de dos partos', () => {
    expect(intervaloEntrePartos(['2024-02-01'])).toBeNull();
  });
});

describe('serviciosPorConcepcion', () => {
  it('divide los servicios entre las preñeces confirmadas', () => {
    expect(serviciosPorConcepcion(historia)).toBe(3);
  });

  it('es nulo sin preñeces confirmadas', () => {
    expect(serviciosPorConcepcion({ servicios: ['2024-05-01'], diagnosticos: [] })).toBeNull();
  });
});

describe('edadAlPrimerParto', () => {
  it('sale en meses cumplidos', () => {
    expect(edadAlPrimerParto('2022-01-15', ['2025-03-01', '2024-02-01'])).toBe(24);
  });

  it('es nula sin nacimiento o sin partos', () => {
    expect(edadAlPrimerParto(null, ['2024-02-01'])).toBeNull();
    expect(edadAlPrimerParto('2022-01-15', [])).toBeNull();
  });
});

describe('duracionDeLaLactancia', () => {
  it('cuenta los días de la lactancia cerrada o, si sigue abierta, hasta hoy', () => {
    expect(duracionDeLaLactancia({ desde: '2025-03-01', hasta: '2025-03-10' }, '2025-09-01')).toBe(10);
    expect(duracionDeLaLactancia({ desde: '2025-08-01', hasta: null }, '2025-09-01')).toBe(32);
  });
});

describe('natalidad', () => {
  it('es el porcentaje de hembras que parieron cría viva', () => {
    expect(natalidad(82, 100)).toBe(82);
    expect(natalidad(1, 3)).toBe(33.3);
  });

  it('es nula sin hembras', () => {
    expect(natalidad(0, 0)).toBeNull();
  });
});

describe('indicadoresDeLaHembra', () => {
  it('junta todos los indicadores', () => {
    expect(indicadoresDeLaHembra(historia)).toEqual({
      diasAbiertos: 184,
      intervaloEntrePartosDias: 394,
      serviciosPorConcepcion: 3,
      edadAlPrimerPartoMeses: 24,
      duracionDeLaLactanciaDias: 185,
    });
  });
});
