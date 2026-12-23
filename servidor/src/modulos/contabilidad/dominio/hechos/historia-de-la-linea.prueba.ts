import { describe, expect, it } from 'vitest';
import { HistoriaDeLaLinea, type MovimientoDeLaLinea } from './historia-de-la-linea.js';

const M = 1_000_000;
const mover = (
  tipo: 'salida' | 'vuelta',
  clave: string,
  { ejercicio, monto = M }: { ejercicio: number; monto?: number },
): MovimientoDeLaLinea => ({ clave, tipo, ejercicio, montoCentavos: monto, transitoria: false });

const compra = { ejercicio: 2026, esNota: false };
const nota = { ejercicio: 2026, esNota: true };

describe('una compra de otro ejercicio', () => {
  it('descartada, devuelta y descartada en el año siguiente va siempre a ajustes', () => {
    const historia = HistoriaDeLaLinea.de(compra, [
      mover('salida', 'a', { ejercicio: 2027 }),
      mover('vuelta', 'a', { ejercicio: 2027 }),
    ]);

    expect(historia.repartir({ ejercicio: 2027, montoCentavos: M })).toEqual({ resultados: 0, ajustes: M });
  });

  it('lo que volvió desde ajustes dos años después regresa a ajustes', () => {
    const historia = HistoriaDeLaLinea.de(compra, [
      mover('salida', 'a', { ejercicio: 2027 }),
      mover('vuelta', 'a', { ejercicio: 2028 }),
    ]);

    expect(historia.repartir({ ejercicio: 2028, montoCentavos: M })).toEqual({ resultados: 0, ajustes: M });
  });

  it('si se descartó el año de la compra y volvió este año, el nuevo descarte va al gasto de este año', () => {
    const historia = HistoriaDeLaLinea.de(compra, [
      mover('salida', 'a', { ejercicio: 2026 }),
      mover('vuelta', 'a', { ejercicio: 2027 }),
    ]);

    expect(historia.repartir({ ejercicio: 2027, montoCentavos: M })).toEqual({ resultados: M, ajustes: 0 });
  });

  it('en partes: al gasto solo lo que la línea abonó este año', () => {
    const historia = HistoriaDeLaLinea.de(compra, [
      mover('salida', 'a', { ejercicio: 2026, monto: 400_000 }),
      mover('vuelta', 'a', { ejercicio: 2027 }),
    ]);

    expect(historia.repartir({ ejercicio: 2027, montoCentavos: M })).toEqual({ resultados: 400_000, ajustes: 600_000 });
  });

  it('lo que fue a la transitoria no cambia la historia', () => {
    const historia = HistoriaDeLaLinea.de(compra, [
      mover('salida', 'a', { ejercicio: 2026 }),
      mover('vuelta', 'a', { ejercicio: 2027 }),
      { ...mover('salida', 'b', { ejercicio: 2027 }), transitoria: true },
      mover('vuelta', 'b', { ejercicio: 2027 }),
    ]);

    expect(historia.repartir({ ejercicio: 2027, montoCentavos: M }).resultados).toBe(M);
    expect(historia.salida('b')).toBeNull();
  });
});

describe('una nota de crédito marcada', () => {
  it('de otro ejercicio abona otros ingresos; devuelta otro año va a ajustes y regresa a ajustes', () => {
    const historia = new HistoriaDeLaLinea(nota);

    expect(historia.repartir({ ejercicio: 2027, montoCentavos: M })).toEqual({ resultados: -M, ajustes: -0 });

    historia.anotar(mover('salida', 'a', { ejercicio: 2027 }));
    historia.anotar(mover('vuelta', 'a', { ejercicio: 2028 }));

    expect(historia.repartir({ ejercicio: 2028, montoCentavos: M })).toEqual({ resultados: -0, ajustes: -M });
  });

  it('del mismo ejercicio abona el gasto', () => {
    const historia = new HistoriaDeLaLinea({ ejercicio: 2027, esNota: true });

    expect(historia.repartir({ ejercicio: 2027, montoCentavos: M })).toEqual({ resultados: -M, ajustes: 0 });
  });
});
