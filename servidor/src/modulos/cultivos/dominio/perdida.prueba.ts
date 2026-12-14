import { describe, expect, it } from 'vitest';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { exigirFechaDePerdida, montoDePerdida, perdidaSinActa, type DatosDePerdida } from './datos-de-perdida.js';
import {
  FechaDePerdidaInvalida,
  PerdidaInvalida,
  PerdidaYaAnulada,
  SoporteOtraSinDetalle,
} from './errores-de-perdidas.js';
import { Perdida, type IdentidadDePerdida } from './perdida.js';

const identidad = (): IdentidadDePerdida => ({
  id: Identificador.nuevo(),
  empresaId: Identificador.nuevo(),
  anio: 2026,
  numero: 1,
});

const datos = (cambios: Partial<DatosDePerdida> = {}): DatosDePerdida => ({
  cicloId: crypto.randomUUID(),
  localidadId: crypto.randomUUID(),
  fecha: '2026-06-01',
  causa: 'granizo',
  detalle: null,
  parcelas: [{ parcelaId: crypto.randomUUID(), superficieCentesimas: 500_000 }],
  porcentajeCentesimas: 2500,
  montoCentavos: 25_000,
  soporte: 'acta_notarial',
  referenciaDelSoporte: null,
  ...cambios,
});

describe('montoDePerdida', () => {
  it('es el porcentaje del saldo del ciclo', () => {
    expect(montoDePerdida({ porcentajeCentesimas: 2500, saldoCentavos: 100_000 })).toBe(25_000);
  });

  it('redondea el centavo hacia arriba en la mitad', () => {
    expect(montoDePerdida({ porcentajeCentesimas: 5000, saldoCentavos: 101 })).toBe(51);
  });

  it('el porcentaje va entre 0.01 y 100', () => {
    expect(() => montoDePerdida({ porcentajeCentesimas: 0, saldoCentavos: 100 })).toThrow(PerdidaInvalida);
    expect(() => montoDePerdida({ porcentajeCentesimas: 10_001, saldoCentavos: 100 })).toThrow(PerdidaInvalida);
  });
});

describe('perdidaSinActa', () => {
  it('sin soporte, o con solo un informe técnico, no cumple la Ley del IVA', () => {
    expect(perdidaSinActa('ninguno')).toBe(true);
    expect(perdidaSinActa('informe_tecnico')).toBe(true);
  });

  it('un acta o una denuncia sí', () => {
    for (const soporte of ['acta_notarial', 'acta_de_la_sat', 'denuncia'] as const)
      expect(perdidaSinActa(soporte)).toBe(false);
  });
});

describe('exigirFechaDePerdida', () => {
  it('no admite fechas futuras ni anteriores al inicio de la empresa', () => {
    const limites = { hoy: '2026-06-01', inicio: '2026-01-01' };

    expect(() => exigirFechaDePerdida('2026-06-02', limites)).toThrow(FechaDePerdidaInvalida);
    expect(() => exigirFechaDePerdida('2025-12-31', limites)).toThrow(FechaDePerdidaInvalida);
    expect(() => exigirFechaDePerdida('2026-02-30', limites)).toThrow(FechaDePerdidaInvalida);
    expect(() => exigirFechaDePerdida('2026-05-01', limites)).not.toThrow();
  });
});

describe('Perdida', () => {
  it('nace vigente con sus datos', () => {
    const perdida = Perdida.registrar(identidad(), datos());

    expect(perdida.instantanea()).toMatchObject({ estado: 'vigente', causa: 'granizo', montoCentavos: 25_000 });
  });

  it('la causa «otra» pide el detalle', () => {
    expect(() => Perdida.registrar(identidad(), datos({ causa: 'otra' }))).toThrow(SoporteOtraSinDetalle);
    expect(() => Perdida.registrar(identidad(), datos({ causa: 'otra', detalle: 'Inundación' }))).not.toThrow();
  });

  it('pide parcelas sin repetir, con superficie y un monto mayor que cero', () => {
    const parcelaId = crypto.randomUUID();
    const repetida = datos({
      parcelas: [
        { parcelaId, superficieCentesimas: 100 },
        { parcelaId, superficieCentesimas: 100 },
      ],
    });

    expect(() => Perdida.registrar(identidad(), datos({ parcelas: [] }))).toThrow(PerdidaInvalida);
    expect(() => Perdida.registrar(identidad(), repetida)).toThrow(PerdidaInvalida);
    expect(() => Perdida.registrar(identidad(), datos({ montoCentavos: 0 }))).toThrow(PerdidaInvalida);
  });

  it('anula una sola vez, con motivo y no antes de la pérdida', () => {
    const perdida = Perdida.registrar(identidad(), datos());

    expect(() => perdida.anular({ fecha: '2026-05-01', motivo: 'Error' })).toThrow(PerdidaInvalida);
    perdida.anular({ fecha: '2026-06-02', motivo: 'Se anotó dos veces' });

    expect(perdida.instantanea().estado).toBe('anulada');
    expect(() => perdida.anular({ fecha: '2026-06-03', motivo: 'otra' })).toThrow(PerdidaYaAnulada);
  });
});
