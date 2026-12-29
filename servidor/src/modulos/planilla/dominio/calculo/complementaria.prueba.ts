import { describe, expect, it } from 'vitest';
import {
  asignadoDe,
  diasDeJornal,
  entradaDeEjemplo,
  entradaDeJornalero,
  montoDe,
  novedadDe,
  reciboDe,
} from './entrada-de-ejemplo.soporte.js';
import type { YaPagado } from './ya-pagado.js';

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

  const asueto = [
    {
      fecha: '2026-03-04',
      nombre: 'Asueto de prueba',
      medioDia: false,
      aplicaA: 'todos' as const,
      origen: 'ley' as const,
    },
  ];

  /** Lo que la ordinaria ya pagó de séptimo por semana y de asueto por día, tomado de sus propias líneas. */
  const yaPagadoPor = (ordinaria: ReturnType<typeof reciboDe>, novedades = diasDeJornal(5)): YaPagado => {
    const delTipo = (clave: string) => ordinaria.lineas.filter((linea) => linea.claveDeSistema === clave);
    return {
      novedades,
      septimo: new Map(
        delTipo('septimo_dia').map((l) => [l.semanaDesde ?? '', { monto: l.monto, laborados: l.cantidad ?? '0' }]),
      ),
      primerDia: new Map(),
      asuetosEnSuspension: new Set(),
      complementos: new Map(),
      septimoEnVacaciones: new Map(),
      asueto: new Map(),
      asuetoPorFecha: new Map(delTipo('asueto_pagado').map((l) => [l.fechaDelAsueto ?? '', l.monto])),
    };
  };

  it('un jornalero con un día olvidado cobra el día y la diferencia del séptimo, con su bonificación', () => {
    const ordinaria = reciboDe(entradaDeJornalero({ novedades: diasDeJornal(5), asuetos: asueto }));
    const complementaria = reciboDe(
      entradaDeJornalero({
        novedades: diasDeJornal(1, '2026-03-07'),
        asuetos: asueto,
        complementaria: true,
        yaPagado: yaPagadoPor(ordinaria),
      }),
    );

    // Cinco días y además el asueto trabajado en el miércoles: (5 × Q110.00 + Q110.00) / 6 (QA-17).
    expect(montoDe(ordinaria, 'SEPTIMO')).toBe(11_000);
    expect(montoDe(complementaria, 'JORNAL')).toBe(11_000);
    expect(montoDe(complementaria, 'SEPTIMO')).toBe(1_833);
    expect(complementaria.lineas.some((linea) => linea.claveDeSistema === 'asueto_pagado')).toBe(false);
    expect(complementaria.diasPagados).toBe('1.17');
    expect(montoDe(complementaria, 'BONIF_INCENTIVO')).toBe(972);
    const total = (codigo: string) => montoDe(ordinaria, codigo) + montoDe(complementaria, codigo);
    expect(total('JORNAL') + total('SEPTIMO')).toBe(66_000 + 12_833);
    // 7 fechas a Q8.33 (6 de jornal y la del séptimo): el asueto trabajado en el miércoles no da otra (BONI-1).
    expect(total('BONIF_INCENTIVO')).toBe(5_833);
  });

  it('una segunda complementaria no vuelve a pagar un séptimo que ya está completo', () => {
    const entrada = entradaDeJornalero({
      novedades: diasDeJornal(1, '2026-03-08'),
      complementaria: true,
      yaPagado: {
        novedades: diasDeJornal(6),
        septimo: new Map([['2026-03-02', { monto: 11_000, laborados: '6.00' }]]),
        asueto: new Map(),
        asuetoPorFecha: new Map(),
        primerDia: new Map(),
        asuetosEnSuspension: new Set(),
        complementos: new Map(),
        septimoEnVacaciones: new Map(),
      },
    });

    const recibo = reciboDe(entrada);

    expect(montoDe(recibo, 'JORNAL')).toBe(11_000);
    expect(recibo.lineas.some((linea) => linea.claveDeSistema === 'septimo_dia')).toBe(false);
  });

  it('el asueto paga la diferencia contra lo que la ordinaria pagó y no suma días otra vez', () => {
    const entrada = entradaDeJornalero({
      novedades: diasDeJornal(1, '2026-03-07'),
      asuetos: asueto,
      complementaria: true,
    });
    const pagoMenor = { ...entrada.yaPagado, asueto: new Map([['2026-03-02', 10_000]]) };
    const sinPago = reciboDe(entrada);
    const conDiferencia = reciboDe({ ...entrada, yaPagado: pagoMenor });
    const pagadoCompleto = reciboDe({
      ...entrada,
      yaPagado: { ...pagoMenor, asueto: new Map([['2026-03-02', 11_000]]) },
    });

    expect(montoDe(sinPago, 'ASUETO')).toBe(11_000);
    expect(montoDe(conDiferencia, 'ASUETO')).toBe(1_000);
    expect(montoDe(pagadoCompleto, 'ASUETO')).toBe(0);
    expect(conDiferencia.diasPagados).toBe(pagadoCompleto.diasPagados);
    expect(sinPago.diasPagados).not.toBe(conDiferencia.diasPagados);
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
