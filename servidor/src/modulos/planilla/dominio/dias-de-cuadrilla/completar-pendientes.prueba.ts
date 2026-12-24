import { describe, expect, it } from 'vitest';
import { completarPendientes, type PersonaGuardada, type RenglonGuardado } from './completar-pendientes.js';
import { DIA_ENTERO } from './partes-del-dia.js';

const conceptos = { jornal: 'jornal', horasExtra: 'extra' };

const porHora = (horas: number): RenglonGuardado =>
  ({
    forma: 'hora',
    seSumaAlDia: false,
    parte: DIA_ENTERO,
    horas,
    cantidad: null,
    precio: { id: 'p', precio: '16' },
    deLaForma: { conceptoId: 'por-hora', usaJornalDeLaPersona: false },
  }) as unknown as RenglonGuardado;

const persona = (horasQueEsperan: number): PersonaGuardada => ({
  trabajadorId: 't',
  causa: null,
  trabajada: DIA_ENTERO,
  tipoDePago: 'destajo',
  jornada: 800,
  horasQueEsperan,
  renglones: [porHora(1300)],
});

describe('completar los pendientes', () => {
  it('no paga las horas que siguen esperando revisión', () => {
    const { novedades } = completarPendientes(persona(100), conceptos, new Set([0]));

    const horas = novedades.map((n) => [n.clase, n.cantidad]);
    expect(horas).toEqual([
      ['horas_ordinarias', 800],
      ['horas', 400],
    ]);
  });

  it('no crea nada de las labores que no se completan', () => {
    expect(completarPendientes(persona(0), conceptos, new Set()).novedades).toEqual([]);
  });
});
