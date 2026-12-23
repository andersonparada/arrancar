import { describe, expect, it } from 'vitest';
import { cosechadoDelContrato } from './cosechas-por-contrato.js';
import { contrato } from './reglas-de-renta.soporte.js';

const tramos = (parcelaIds: string[], desde: string, hasta: string | null = null) =>
  parcelaIds.map((parcelaId) => ({ parcelaId, desde, hasta }));
// Parcelas dice cuándo manda cada uno: el viejo, hasta que empieza el nuevo; el nuevo, también después de vencido.
const viejo = contrato({
  ...{ contratoId: 'viejo', numero: 1, fechaDeInicio: '2026-01-01', fechaDeFin: '2026-10-31' },
  cubiertas: tramos(['p1', 'p2'], '2026-01-01', '2026-10-31'),
});
const nuevo = contrato({ contratoId: 'nuevo', numero: 2, fechaDeInicio: '2026-11-01', fechaDeFin: '2027-10-31' });
const parcelas = [
  { parcelaId: 'p1', areaSembradaCentesimas: 1000 },
  { parcelaId: 'p2', areaSembradaCentesimas: 1000 },
];
const cosechas = [
  { fecha: '2026-09-15', cantidad: '50.0000' },
  { fecha: '2026-11-10', cantidad: '30.0000' },
];

describe('lo cosechado que cuenta para cada contrato', () => {
  it('cada contrato cuenta las cosechas de los días en que manda', () => {
    expect(cosechadoDelContrato(viejo, { cosechas, parcelas })).toEqual({ total: '50.0000', fuera: [] });
    expect(cosechadoDelContrato(nuevo, { cosechas, parcelas })).toEqual({ total: '30.0000', fuera: [] });
  });

  it('un contrato que empieza después de la última cosecha tiene base cero', () => {
    const resultado = cosechadoDelContrato(nuevo, { cosechas: [cosechas[0]!], parcelas });

    expect(resultado).toEqual({ total: '0.0000', fuera: [] });
  });

  it('lo cosechado cuando ya no regía, pero todavía manda, cuenta y se avisa', () => {
    const tarde = [{ fecha: '2027-12-01', cantidad: '20.0000' }];

    expect(cosechadoDelContrato(viejo, { cosechas: tarde, parcelas })).toEqual({ total: '0.0000', fuera: [] });
    expect(cosechadoDelContrato(nuevo, { cosechas: tarde, parcelas })).toEqual({
      total: '20.0000',
      fuera: [
        { fecha: '2027-12-01', contratoId: 'nuevo', numero: 2, parcelaId: 'p1' },
        { fecha: '2027-12-01', contratoId: 'nuevo', numero: 2, parcelaId: 'p2' },
      ],
    });
  });

  it('un contrato prorrogado sigue rigiendo sin aviso; sin cosechas la base es nula', () => {
    const prorrogado = contrato({ prorrogaAutomatica: true, fechaDeFin: '2026-10-31' });

    expect(cosechadoDelContrato(prorrogado, { cosechas, parcelas })).toEqual({ total: '80.0000', fuera: [] });
    expect(cosechadoDelContrato(prorrogado, { cosechas: [], parcelas }).total).toBeNull();
  });

  it('un contrato terminado antes de tiempo deja de regir el día de su terminación', () => {
    const terminado = contrato({ estado: 'terminado', fechaDeTerminacion: '2026-09-01', fechaDeFin: '2026-12-31' });

    expect(cosechadoDelContrato(terminado, { cosechas: [cosechas[0]!], parcelas })).toEqual({
      total: '50.0000',
      fuera: [
        { fecha: '2026-09-15', contratoId: 'c1', numero: 1, parcelaId: 'p1' },
        { fecha: '2026-09-15', contratoId: 'c1', numero: 1, parcelaId: 'p2' },
      ],
    });
  });

  it('una cosecha del ciclo entero se reparte entre las parcelas por su área sembrada', () => {
    const grande = [
      { parcelaId: 'p1', areaSembradaCentesimas: 3000 },
      { parcelaId: 'p2', areaSembradaCentesimas: 1000 },
    ];
    const soloP2 = contrato({ parcelaIds: ['p2'] });

    const resultado = cosechadoDelContrato(soloP2, { cosechas: [cosechas[0]!], parcelas: grande });

    expect(resultado.total).toBe('12.5000');
  });

  it('una parcela sin contrato (tierra propia) no cuenta para nadie ni avisa', () => {
    const soloP1 = contrato({ parcelaIds: ['p1'] });

    const resultado = cosechadoDelContrato(soloP1, { cosechas: [cosechas[0]!], parcelas });

    expect(resultado).toEqual({ total: '25.0000', fuera: [] });
  });
});
