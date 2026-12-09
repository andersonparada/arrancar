import { describe, expect, it } from 'vitest';
import {
  asignadoDe,
  diasDeJornal,
  entradaDeEjemplo,
  entradaDeJornalero,
  montoDe,
  novedadDe,
  reciboDe,
  SEMANA,
} from './entrada-de-ejemplo.soporte.js';

const QUINCENA = { desde: '2026-03-01', hasta: '2026-03-15' };

describe('motor: planilla complementaria (§3.7, solo lo que faltó)', () => {
  const horasOlvidadas = novedadDe({
    fecha: '2026-03-10',
    clase: 'horas',
    conceptoId: 'horas_extra',
    cantidad: '2.00',
  });

  it('un sueldo no vuelve a pagar sus días ni la bonificación: solo la novedad olvidada', () => {
    const ordinaria = reciboDe(entradaDeEjemplo({ periodo: QUINCENA, novedades: [horasOlvidadas] }));
    const complementaria = reciboDe(
      entradaDeEjemplo({ periodo: QUINCENA, novedades: [horasOlvidadas], complementaria: true }),
    );

    expect(ordinaria.diasPagados).toBe('15.00');
    expect(montoDe(ordinaria, 'SUELDO')).toBe(200_000);
    expect(complementaria.diasPagados).toBe('0.00');
    expect(montoDe(complementaria, 'SUELDO')).toBe(0);
    expect(montoDe(complementaria, 'BONIF_INCENTIVO')).toBe(0);
    expect(montoDe(complementaria, 'HORAS_EXTRA')).toBe(montoDe(ordinaria, 'HORAS_EXTRA'));
    expect(complementaria.devengado).toBe(montoDe(complementaria, 'HORAS_EXTRA'));
  });

  it('un jornalero no vuelve a cobrar el séptimo ni el asueto: solo los días olvidados', () => {
    const asueto = [{ fecha: '2026-03-04', nombre: 'Asueto de prueba', medioDia: false, origen: 'ley' as const }];
    const ordinaria = reciboDe(entradaDeJornalero({ novedades: diasDeJornal(5), asuetos: asueto }));
    const complementaria = reciboDe(
      entradaDeJornalero({ novedades: diasDeJornal(1, SEMANA.desde), asuetos: asueto, complementaria: true }),
    );

    expect(ordinaria.lineas.some((linea) => linea.claveDeSistema === 'septimo_dia')).toBe(true);
    expect(complementaria.lineas.some((linea) => linea.claveDeSistema === 'septimo_dia')).toBe(false);
    expect(ordinaria.lineas.some((linea) => linea.claveDeSistema === 'asueto_pagado')).toBe(true);
    expect(complementaria.lineas.some((linea) => linea.claveDeSistema === 'asueto_pagado')).toBe(false);
    expect(complementaria.diasPagados).toBe('1.00');
    expect(montoDe(complementaria, 'JORNAL')).toBe(11_000);
    expect(montoDe(complementaria, 'BONIF_INCENTIVO')).toBe(833);
  });

  it('no paga los conceptos asignados a la condición, solo da las tarifas de las novedades', () => {
    const recibo = reciboDe(
      entradaDeEjemplo({
        periodo: QUINCENA,
        tramos: [
          {
            desde: QUINCENA.desde,
            hasta: QUINCENA.hasta,
            condicion: entradaDeEjemplo().tramos[0]!.condicion,
            asignados: [asignadoDe('sueldo_ordinario'), asignadoDe('horas_extra', { valor: '30.00' })],
          },
        ],
        novedades: [horasOlvidadas],
        complementaria: true,
      }),
    );

    expect(montoDe(recibo, 'SUELDO')).toBe(0);
    expect(montoDe(recibo, 'HORAS_EXTRA')).toBe(9_000);
  });
});
