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
  conceptoDelJornal: 'jornal',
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

  it('en el sábado normal, lo que falta para el día nace con el concepto del jornal de la persona', () => {
    const sabado: PersonaGuardada = {
      ...persona(0),
      causa: 'horario_normal',
      trabajada: DIA_ENTERO / 2,
      renglones: [{ ...porHora(400), parte: DIA_ENTERO / 2 }],
    };

    const { novedades } = completarPendientes(sabado, conceptos, new Set([0]));

    expect(novedades.map((n) => [n.clase, n.conceptoId, n.cantidad, n.precio])).toEqual([
      ['horas_ordinarias', 'por-hora', 400, '16'],
      ['dias', 'jornal', 5000, '128.00'],
    ]);
  });

  it('no crea nada de las labores que no se completan', () => {
    expect(completarPendientes(persona(0), conceptos, new Set()).novedades).toEqual([]);
  });
});
