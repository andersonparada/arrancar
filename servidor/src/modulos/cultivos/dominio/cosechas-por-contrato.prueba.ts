import { describe, expect, it } from 'vitest';
import { cosechadoDelContrato, type EntradaDeLaBase } from './cosechas-por-contrato.js';
import { contrato } from './reglas-de-renta.soporte.js';

const viejo = contrato({ contratoId: 'viejo', numero: 1, fechaDeInicio: '2026-01-01', fechaDeFin: '2026-10-31' });
const nuevo = contrato({ contratoId: 'nuevo', numero: 2, fechaDeInicio: '2026-11-01', fechaDeFin: '2027-10-31' });
const parcelas = [
  { parcelaId: 'p1', areaSembradaCentesimas: 1000 },
  { parcelaId: 'p2', areaSembradaCentesimas: 1000 },
];
const cosechas = [
  { parcelaId: null, fecha: '2026-09-15', cantidad: '50.0000' },
  { parcelaId: null, fecha: '2026-11-10', cantidad: '30.0000' },
];

/** La cuenta con la base predeterminada; de ella, el total y lo que cayó fuera de contrato. */
function cuenta(contratoPorContar: Parameters<typeof cosechadoDelContrato>[0], entrada: Omit<EntradaDeLaBase, 'base'>) {
  const { total, fuera } = cosechadoDelContrato(contratoPorContar, { ...entrada, base: 'parcela_anotada' });
  return { total, fuera };
}

describe('lo cosechado que cuenta para cada contrato', () => {
  it('cada contrato cuenta las cosechas con fecha dentro de su vigencia', () => {
    const contratos = [viejo, nuevo];

    expect(cuenta(viejo, { contratos, cosechas, parcelas })).toEqual({ total: '50.0000', fuera: [] });
    expect(cuenta(nuevo, { contratos, cosechas, parcelas })).toEqual({ total: '30.0000', fuera: [] });
  });

  it('un contrato que empieza después de la última cosecha tiene base cero', () => {
    const resultado = cuenta(nuevo, { contratos: [viejo, nuevo], cosechas: [cosechas[0]!], parcelas });

    expect(resultado).toEqual({ total: '0.0000', fuera: [] });
  });

  it('una cosecha fuera de todo contrato va al último que venció antes de ella', () => {
    const tarde = [{ parcelaId: null, fecha: '2027-12-01', cantidad: '20.0000' }];
    const contratos = [viejo, nuevo];

    expect(cuenta(viejo, { contratos, cosechas: tarde, parcelas })).toEqual({
      total: '0.0000',
      fuera: [],
    });
    expect(cuenta(nuevo, { contratos, cosechas: tarde, parcelas })).toEqual({
      total: '20.0000',
      fuera: [
        { fecha: '2027-12-01', contratoId: 'nuevo', numero: 2, parcelaId: 'p1' },
        { fecha: '2027-12-01', contratoId: 'nuevo', numero: 2, parcelaId: 'p2' },
      ],
    });
  });

  it('una cosecha anterior a todos los contratos no se carga a ninguno', () => {
    const temprano = [{ parcelaId: null, fecha: '2025-12-01', cantidad: '20.0000' }];

    expect(cuenta(viejo, { contratos: [viejo], cosechas: temprano, parcelas })).toEqual({
      total: '0.0000',
      fuera: [],
    });
  });

  it('un contrato prorrogado o sin fin sigue rigiendo; sin cosechas la base es nula', () => {
    const prorrogado = contrato({ prorrogaAutomatica: true, fechaDeFin: '2026-10-31' });

    expect(cuenta(prorrogado, { contratos: [prorrogado], cosechas, parcelas }).total).toBe('80.0000');
    expect(cuenta(prorrogado, { contratos: [prorrogado], cosechas: [], parcelas }).total).toBeNull();
  });

  it('un contrato terminado antes de tiempo deja de regir el día de su terminación', () => {
    const terminado = contrato({ estado: 'terminado', fechaDeTerminacion: '2026-09-01', fechaDeFin: '2026-12-31' });

    expect(cuenta(terminado, { contratos: [terminado], cosechas: [cosechas[0]!], parcelas })).toEqual({
      total: '50.0000',
      fuera: [
        { fecha: '2026-09-15', contratoId: 'c1', numero: 1, parcelaId: 'p1' },
        { fecha: '2026-09-15', contratoId: 'c1', numero: 1, parcelaId: 'p2' },
      ],
    });
  });

  it('con dos parcelas, la vencida de una recibe su parte y su aviso aunque la otra siga vigente', () => {
    const a = contrato({
      contratoId: 'a',
      numero: 1,
      parcelaIds: ['p1'],
      fechaDeInicio: '2026-01-01',
      fechaDeFin: '2027-12-31',
    });
    const b = contrato({
      contratoId: 'b',
      numero: 2,
      parcelaIds: ['p2'],
      fechaDeInicio: '2026-01-01',
      fechaDeFin: '2026-10-31',
    });
    const entrada = {
      contratos: [a, b],
      cosechas: [{ parcelaId: null, fecha: '2026-11-15', cantidad: '100.0000' }],
      parcelas,
    };

    expect(cuenta(a, entrada)).toEqual({ total: '50.0000', fuera: [] });
    expect(cuenta(b, entrada)).toEqual({
      total: '50.0000',
      fuera: [{ fecha: '2026-11-15', contratoId: 'b', numero: 2, parcelaId: 'p2' }],
    });
  });

  it('una cosecha del ciclo entero se reparte entre las parcelas por su área sembrada', () => {
    const grande = [
      { parcelaId: 'p1', areaSembradaCentesimas: 3000 },
      { parcelaId: 'p2', areaSembradaCentesimas: 1000 },
    ];
    const soloP2 = contrato({ parcelaIds: ['p2'] });

    const resultado = cuenta(soloP2, { contratos: [soloP2], cosechas: [cosechas[0]!], parcelas: grande });

    expect(resultado.total).toBe('12.5000');
  });

  it('una parcela sin contrato (tierra propia) no cuenta para nadie ni avisa', () => {
    const soloP1 = contrato({ parcelaIds: ['p1'] });

    const resultado = cuenta(soloP1, { contratos: [soloP1], cosechas: [cosechas[0]!], parcelas });

    expect(resultado).toEqual({ total: '25.0000', fuera: [] });
  });
});
