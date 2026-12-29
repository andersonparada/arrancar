import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { InteresDeCargo } from '../../servicios/tipos-de-intereses';
import { aplicarAlMasViejo } from '../cobros/edicion-de-cobro';
import {
  avisoDeTasa,
  prioridadesDelPago,
  problemaDelPacto,
  problemaDelReparto,
  repartirElDocumento,
  textoDeLaTasa,
} from './edicion-de-intereses';

const referencia = {
  promedio: 13.05,
  fuente: 'Banguat',
  fecha: '2026-11-30',
  factor: 2,
  maxima: 26.1,
  propuesta: 11.05,
};

const cargo = (cargoId: string, pendiente: string, tasaAnual = 18) =>
  ({ cargoId, pendiente, tasaAnual }) as InteresDeCargo;

const pacto = {
  clienteId: 'c',
  tasaAnual: 12,
  desde: '2026-10-01',
  usoDelCliente: 'reventa' as const,
  justificacionDelUso: 'Revende abarrotes',
  motivoDeLaTasa: null,
  archivoId: 'a',
  entregoCopia: true,
};

describe('edición de los intereses por mora', () => {
  beforeEach(() => setActivePinia(createPinia()));

  it('muestra la tasa mensual y anual', () => {
    expect(textoDeLaTasa(36)).toBe('3.00 % mensual (36.00 % anual)');
  });

  it('bloquea sobre el doble y avisa sobre el promedio', () => {
    expect(avisoDeTasa(12, referencia)).toBeNull();
    expect(avisoDeTasa(18, referencia)?.tono).toBe('aviso');
    expect(avisoDeTasa(36, referencia)?.tono).toBe('bloqueo');
  });

  it('pide lo que falta del pacto', () => {
    expect(problemaDelPacto(pacto, referencia)).toBeNull();
    expect(problemaDelPacto({ ...pacto, tasaAnual: 18 }, referencia)).toContain('motivo');
    expect(problemaDelPacto({ ...pacto, archivoId: '' }, referencia)).toContain('Adjunte');
    expect(problemaDelPacto({ ...pacto, entregoCopia: false }, referencia)).toContain('copia');
  });

  it('reparte el documento entre lo pendiente y exige que cuadre', () => {
    const cargos = [cargo('a', '50.00'), cargo('b', '0.00'), cargo('c', '40.00')];
    expect(repartirElDocumento(cargos, '70.00')).toEqual({ a: '50.00', c: '20.00' });
    expect(problemaDelReparto({ a: '50.00', c: '20.00' }, '70.00')).toBeNull();
    expect(problemaDelReparto({ a: '50.00' }, '70.00')).toContain('suman');
  });

  it('propone pagar primero el interés documentado y luego lo de mayor tasa (ejemplo 8)', () => {
    const saldos = [
      { id: 'a', fechaEmision: '2026-01-01', saldo: '1000.00' },
      { id: 'b', fechaEmision: '2026-02-01', saldo: '1000.00' },
      { id: 'i', fechaEmision: '2026-03-01', saldo: '80.00' },
    ];
    const prioridades = prioridadesDelPago([cargo('b', '1.00')], ['i']);
    expect(aplicarAlMasViejo(saldos, 108_000, prioridades)).toEqual({ i: '80.00', b: '1000.00' });
    expect(aplicarAlMasViejo(saldos, 108_000)).toEqual({ a: '1000.00', b: '80.00' });
  });
});
