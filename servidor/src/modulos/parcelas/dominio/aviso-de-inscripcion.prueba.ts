import { describe, expect, it } from 'vitest';
import { avisoDeInscripcion, sumarMeses, type ContratoParaElAviso } from './aviso-de-inscripcion.js';

const umbrales = { mesesParaInscribir: 36, mesesDeAnticipo: 12 };
const hoy = '2026-11-24';

const contrato = (cambios: Partial<ContratoParaElAviso> = {}): ContratoParaElAviso => ({
  clase: 'arrendamiento',
  inscrito: false,
  fechaDeInicio: '2026-01-01',
  fechaDeFin: '2026-12-31',
  prorrogaAutomatica: false,
  mesesDeRentaAnticipada: 0,
  tipoDeDocumento: 'escritura_publica',
  ...cambios,
});

const aviso = (cambios: Partial<ContratoParaElAviso>) => avisoDeInscripcion(contrato(cambios), { hoy, umbrales });

describe('sumarMeses', () => {
  it('29-feb-2024 más 36 meses es 28-feb-2027, como PostgreSQL', () => {
    expect(sumarMeses('2024-02-29', 36)).toBe('2027-02-28');
  });

  it('cruza el año y respeta el último día del mes', () => {
    expect(sumarMeses('2026-01-31', 1)).toBe('2026-02-28');
    expect(sumarMeses('2026-11-15', 3)).toBe('2027-02-15');
  });
});

describe('avisoDeInscripcion', () => {
  it('del 1-ene-2026 al 1-ene-2029 avisa (tres años y un día)', () => {
    expect(aviso({ fechaDeFin: '2029-01-01' }).debeInscribirse).toBe(true);
  });

  it('al 31-dic-2028 son tres años justos y no avisa', () => {
    expect(aviso({ fechaDeFin: '2028-12-31' }).debeInscribirse).toBe(false);
  });

  it('con más de doce meses de renta anticipada avisa; con doce, no', () => {
    expect(aviso({ mesesDeRentaAnticipada: 13 }).debeInscribirse).toBe(true);
    expect(aviso({ mesesDeRentaAnticipada: 12 }).debeInscribirse).toBe(false);
  });

  it('el usufructo siempre debe inscribirse, aunque dure un año', () => {
    expect(aviso({ clase: 'usufructo' }).debeInscribirse).toBe(true);
  });

  it('la aparcería usa los umbrales del arrendamiento; el comodato y «otro» nunca avisan', () => {
    expect(aviso({ clase: 'aparceria', fechaDeFin: '2029-01-01' }).debeInscribirse).toBe(true);
    expect(aviso({ clase: 'comodato', fechaDeFin: '2040-01-01', mesesDeRentaAnticipada: 40 })).toMatchObject({
      debeInscribirse: false,
      revisar: false,
    });
    expect(aviso({ clase: 'otro', fechaDeFin: null }).mensajes).toEqual([]);
  });

  it('un contrato inscrito no avisa nada', () => {
    expect(aviso({ clase: 'usufructo', inscrito: true }).mensajes).toEqual([]);
  });

  it('si debe inscribirse y no es escritura pública, lo dice (art. 1576)', () => {
    const sinEscritura = aviso({ clase: 'usufructo', tipoDeDocumento: 'documento_privado' });
    expect(sinEscritura.mensajes.join(' ')).toContain('escritura pública');
    expect(aviso({ clase: 'usufructo' }).mensajes.join(' ')).not.toContain('escritura pública');
    expect(aviso({ clase: 'usufructo', tipoDeDocumento: null }).mensajes.join(' ')).toContain('escritura pública');
  });

  it('el indefinido lleva el aviso suave, sin ser obligatorio', () => {
    expect(aviso({ fechaDeFin: null })).toMatchObject({ debeInscribirse: false, revisar: true });
  });

  it('con prórroga automática, revisa solo cuando ya pasó del plazo', () => {
    expect(aviso({ prorrogaAutomatica: true, fechaDeInicio: '2020-01-01', fechaDeFin: '2021-01-01' }).revisar).toBe(
      true,
    );
    expect(aviso({ prorrogaAutomatica: true }).revisar).toBe(false);
    expect(aviso({ fechaDeInicio: '2020-01-01', fechaDeFin: '2021-01-01' }).revisar).toBe(false);
  });
});
