import { describe, expect, it } from 'vitest';
import type { EstadoDeLaLinea, Parte } from './partes-de-la-retencion.js';
import { seguimientoDe, type LineaQueSeSigue } from './seguimiento-de-la-retencion.js';

const parte = (monto: number): Parte => ({ monto, puedePagar: monto > 0, porQueNo: [], conExcepcion: false });

const estado = (cambios: Partial<EstadoDeLaLinea> = {}): EstadoDeLaLinea => ({
  devuelto: 0,
  enDisputa: 0,
  frenado: 0,
  pagado: 0,
  porPagar: 10_000,
  sinDisputa: parte(10_000),
  liberada: parte(0),
  porLiberacion: [],
  seLiberaHoy: null,
  situacion: null,
  urgente: false,
  impedimento: null,
  ...cambios,
});

const linea = (cambios: Partial<LineaQueSeSigue> = {}): LineaQueSeSigue => ({
  clase: 'embargo_alimentos',
  monto: 10_000,
  aprobadaEl: '2026-03-01',
  noCupo: false,
  informada: false,
  ...cambios,
});

const seguir = (
  cambiosDeLinea: Partial<LineaQueSeSigue> = {},
  cambiosDeEstado: Partial<EstadoDeLaLinea> = {},
  hoy = '2026-03-02',
) => seguimientoDe(linea(cambiosDeLinea), { estado: estado(cambiosDeEstado), avisos: [], hoy, plazoEnDias: 5 });

const frenada = { enDisputa: 10_000, sinDisputa: parte(0) };

describe('seguimiento de lo retenido', () => {
  it('sin nada pendiente no urge, no vence ni pide informar', () => {
    expect(seguir({}, {}, '2026-04-01')).toEqual({
      diasDesdeLaAprobacion: 31,
      porInformar: [],
      alimentosEnCero: false,
      urgente: false,
      vencido: false,
    });
  });

  it('una orden de alimentos en la que no se retuvo nada urge desde el primer día', () => {
    const seguimiento = seguir({ monto: 0, noCupo: true }, { porPagar: 0, sinDisputa: parte(0) }, '2026-03-01');

    expect(seguimiento).toMatchObject({ alimentosEnCero: true, urgente: true, porInformar: ['no_alcanza'] });
    expect(seguimiento.vencido).toBe(false);
  });

  it('fijada a mano en cero en el recibo, sin pendiente, urge y pide informar hasta que se anota', () => {
    const aMano = { monto: 0, noCupo: false };
    const sinPagar = { porPagar: 0, sinDisputa: parte(0) };

    expect(seguir(aMano, sinPagar)).toMatchObject({
      alimentosEnCero: true,
      urgente: true,
      porInformar: ['no_alcanza'],
    });
    expect(seguir({ ...aMano, informada: true }, sinPagar)).toMatchObject({ porInformar: [] });
  });

  it('unos alimentos con todo frenado también', () => {
    expect(seguir({}, frenada)).toMatchObject({ alimentosEnCero: true, urgente: true, porInformar: ['disputa'] });
  });

  it('un común frenado no urge: se resalta al pasar el plazo', () => {
    const comun = { clase: 'embargo_comun' as const };

    expect(seguir(comun, frenada, '2026-03-06')).toMatchObject({ urgente: false, vencido: false });
    expect(seguir(comun, frenada, '2026-03-07')).toMatchObject({ urgente: false, vencido: true });
  });

  it('por aclarar pide el informe y vence con el mismo plazo', () => {
    const seguimiento = seguir({ clase: 'embargo_comun' }, { situacion: 'por_aclarar' }, '2026-03-09');

    expect(seguimiento).toMatchObject({ porInformar: ['pide_aclaracion'], vencido: true });
  });

  it('con el informe anotado deja de pedirlo, y lo frenado sigue venciendo', () => {
    const seguimiento = seguir({ clase: 'embargo_comun', informada: true }, frenada, '2026-03-09');

    expect(seguimiento).toMatchObject({ porInformar: [], vencido: true });
  });

  it('lo que no es embargo no se informa al juzgado', () => {
    expect(seguir({ clase: 'cuota_sindical' }, frenada)).toMatchObject({ porInformar: [], urgente: false });
  });
});
