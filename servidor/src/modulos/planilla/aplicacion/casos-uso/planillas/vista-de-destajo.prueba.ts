import { describe, expect, it } from 'vitest';
import type { PendienteDeDestajo } from '../../pendientes-de-destajo.js';
import { vistaDeDestajo } from './vista-de-destajo.js';

const conUnidades = (cantidad: string) =>
  ({
    trabajadorId: 'ana',
    nombre: 'Ana',
    fecha: '2026-12-25',
    anotado: [{ cantidad: '4.00' }],
    sinParte: [{ clase: 'unidades', cantidad, unidad: 'caja' }],
  }) as unknown as PendienteDeDestajo;

const unidadesDelDia = (cantidad: string) =>
  vistaDeDestajo(
    { horasSinProducir: [conUnidades(cantidad)], unidadesSinSeparar: [] },
    { conDiferencia: false, conMontos: false },
  ).horasSinProducir[0]!.personas[0]!.unidadesDelDia;

describe('unidades del día en lo que se pregunta', () => {
  it('concuerdan con la cantidad, sin decimales de sobra', () => {
    expect(unidadesDelDia('40.00')).toBe('40 cajas');
    expect(unidadesDelDia('1.00')).toBe('1 caja');
  });
});
