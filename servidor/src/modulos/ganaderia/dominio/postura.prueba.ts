import { describe, expect, it } from 'vitest';
import type { PropiedadesDeMovimiento, TipoDeMovimiento } from './movimiento-de-lote.js';
import { posturaDe } from './postura.js';

const movimiento = (tipo: TipoDeMovimiento, fecha: string, cabezas: number) =>
  ({ tipo, fecha, cabezas, categoria: 'gallina', estado: 'vigente' }) as unknown as PropiedadesDeMovimiento;

const dia = (numero: number) => `2026-06-${String(numero).padStart(2, '0')}`;

const huevos = (fecha: string, buenos: number) => ({ fecha, buenos, sucios: 0, rotos: 0 });

/** 500 gallinas y dos muertes, una el segundo día y otra el quinto, con 55 kg de alimento cada día. */
const semana = () => {
  const libro = [
    movimiento('alta_inicial', dia(1), 500),
    movimiento('muerte', dia(2), 1),
    movimiento('muerte', dia(5), 1),
  ];
  const buenos = [430, 435, 434, 433, 430, 431, 432];
  const sucios = [12, 10, 9, 10, 11, 10, 11];
  const rotos = [8, 5, 6, 6, 7, 7, 5];
  return {
    libro,
    huevos: buenos.map((b, i) => ({ ...huevos(dia(i + 1), b), sucios: sucios[i]!, rotos: rotos[i]! })),
    alimento: buenos.map((_, i) => ({ fecha: dia(i + 1), centikilos: 5500 })),
  };
};

describe('la postura de un lote', () => {
  it('divide los huevos puestos entre las gallinas-día, con la base del cierre del día anterior', () => {
    expect(posturaDe(semana())).toMatchObject({
      desde: dia(1),
      hasta: dia(7),
      puestos: 3142,
      gallinasDia: 3493,
      porcentaje: 89.95,
      diasSinAnotar: 0,
      incompleto: false,
      alimentoKg: 385,
      gramosPorAveDia: 110.2,
      kilosPorDocena: 1.47,
    });
  });

  it('quien recoge cada dos días no sale arriba de la realidad: el día sin anotar cuenta', () => {
    const datos = {
      libro: [movimiento('alta_inicial', '2026-05-01', 20)],
      huevos: [huevos(dia(1), 15), huevos(dia(3), 31)],
      alimento: [],
    };

    expect(posturaDe(datos)).toMatchObject({
      puestos: 46,
      gallinasDia: 60,
      porcentaje: 76.67,
      diasSinAnotar: 1,
      incompleto: false,
      gramosPorAveDia: null,
    });
  });

  it('con más de tres días seguidos sin anotar sale incompleta', () => {
    const datos = {
      libro: [movimiento('alta_inicial', '2026-05-01', 20)],
      huevos: [huevos(dia(1), 15), huevos(dia(6), 60)],
      alimento: [{ fecha: dia(1), centikilos: 1000 }],
    };

    expect(posturaDe(datos)).toMatchObject({ diasSinAnotar: 4, incompleto: true, alimentoKg: 10 });
    expect(posturaDe(datos).kilosPorDocena).toBeNull();
  });

  it('sin huevos anotados no hay porcentaje, pero sí el total de alimento', () => {
    const datos = { libro: [], huevos: [], alimento: [{ fecha: dia(1), centikilos: 250 }] };

    expect(posturaDe(datos)).toMatchObject({ desde: null, porcentaje: null, puestos: 0, alimentoKg: 2.5 });
  });
});
