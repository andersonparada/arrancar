import { describe, expect, it } from 'vitest';
import { cosechadoDelContrato } from './cosechas-por-contrato.js';
import { contrato } from './reglas-de-renta.soporte.js';

const viejo = contrato({ contratoId: 'viejo', numero: 1, fechaDeInicio: '2026-01-01', fechaDeFin: '2026-10-31' });
const nuevo = contrato({ contratoId: 'nuevo', numero: 2, fechaDeInicio: '2026-11-01', fechaDeFin: '2027-10-31' });
const cosechas = [
  { fecha: '2026-09-15', cantidad: '50.0000' },
  { fecha: '2026-11-10', cantidad: '30.0000' },
];

describe('lo cosechado que cuenta para cada contrato', () => {
  it('cada contrato cuenta las cosechas con fecha dentro de su vigencia', () => {
    const contratos = [viejo, nuevo];

    expect(cosechadoDelContrato(viejo, { contratos, cosechas })).toEqual({ total: '50.0000', fuera: [] });
    expect(cosechadoDelContrato(nuevo, { contratos, cosechas })).toEqual({ total: '30.0000', fuera: [] });
  });

  it('un contrato que empieza después de la última cosecha tiene base cero', () => {
    const resultado = cosechadoDelContrato(nuevo, { contratos: [viejo, nuevo], cosechas: [cosechas[0]!] });

    expect(resultado).toEqual({ total: '0.0000', fuera: [] });
  });

  it('una cosecha fuera de todo contrato va al último que venció antes de ella', () => {
    const tarde = [{ fecha: '2027-12-01', cantidad: '20.0000' }];
    const contratos = [viejo, nuevo];

    expect(cosechadoDelContrato(viejo, { contratos, cosechas: tarde })).toEqual({ total: '0.0000', fuera: [] });
    expect(cosechadoDelContrato(nuevo, { contratos, cosechas: tarde })).toEqual({
      total: '20.0000',
      fuera: [{ fecha: '2027-12-01', contratoId: 'nuevo', numero: 2 }],
    });
  });

  it('una cosecha anterior a todos los contratos no se carga a ninguno', () => {
    const temprano = [{ fecha: '2025-12-01', cantidad: '20.0000' }];

    expect(cosechadoDelContrato(viejo, { contratos: [viejo], cosechas: temprano })).toEqual({
      total: '0.0000',
      fuera: [],
    });
  });

  it('un contrato prorrogado o sin fin sigue rigiendo; sin cosechas la base es nula', () => {
    const prorrogado = contrato({ prorrogaAutomatica: true, fechaDeFin: '2026-10-31' });

    expect(cosechadoDelContrato(prorrogado, { contratos: [prorrogado], cosechas }).total).toBe('80.0000');
    expect(cosechadoDelContrato(prorrogado, { contratos: [prorrogado], cosechas: [] }).total).toBeNull();
  });

  it('un contrato terminado antes de tiempo deja de regir el día de su terminación', () => {
    const terminado = contrato({ estado: 'terminado', fechaDeTerminacion: '2026-09-01', fechaDeFin: '2026-12-31' });

    expect(cosechadoDelContrato(terminado, { contratos: [terminado], cosechas: [cosechas[0]!] })).toEqual({
      total: '50.0000',
      fuera: [{ fecha: '2026-09-15', contratoId: 'c1', numero: 1 }],
    });
  });
});
