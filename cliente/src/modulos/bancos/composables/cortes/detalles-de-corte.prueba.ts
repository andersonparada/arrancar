import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { CorteDeTarjeta } from '../../servicios/cortes-de-tarjeta.api';
import { periodoDeConciliacion, tituloDeConciliar } from '../conciliaciones/detalles-de-conciliacion';
import { detallesDeCorte, textoDeConfirmacionDeCorte, tituloDeCorte } from './detalles-de-corte';

beforeEach(() => setActivePinia(createPinia()));

const corte: CorteDeTarjeta = {
  id: 'c1',
  cuentaBancariaId: 'k1',
  fechaDeCorte: '2026-01-15',
  fechaLimiteDePago: '2026-02-04',
  saldoAlCorte: '4500.00',
  pagoMinimo: '450.00',
  pagoDeContado: null,
  observaciones: null,
  conciliacionId: null,
};

describe('detallesDeCorte', () => {
  it('muestra lo que se debe y hasta cuándo, y omite lo que el estado de cuenta no trae', () => {
    const etiquetas = detallesDeCorte(corte).map((d) => d.etiqueta);
    expect(etiquetas).toEqual(['Saldo por pagar', 'Fecha límite de pago', 'Pago mínimo']);
  });

  it('agrega el pago de contado y las observaciones cuando existen', () => {
    const etiquetas = detallesDeCorte({ ...corte, pagoDeContado: '4500.00', observaciones: 'Cargo en disputa' }).map(
      (d) => d.etiqueta,
    );
    expect(etiquetas).toEqual([
      'Saldo por pagar',
      'Fecha límite de pago',
      'Pago mínimo',
      'Pago de contado',
      'Observaciones',
    ]);
  });

  it('el título lleva la fecha del corte', () => {
    expect(tituloDeCorte(corte)).toContain('Corte del');
  });

  it('la confirmación dice qué se concilia y contra qué saldo', () => {
    const texto = textoDeConfirmacionDeCorte(corte);
    expect(texto).toContain('saldo por pagar');
    expect(texto).toContain('4,500.00');
  });
});

describe('el período de una conciliación de tarjeta', () => {
  it('una cuenta común se rotula por mes', () => {
    expect(periodoDeConciliacion({ anio: 2026, mes: 1, hasta: '2026-01-31', corteId: null })).toBe('Enero 2026');
    expect(tituloDeConciliar({ anio: 2026, mes: 1 })).toBe('Conciliar Enero 2026');
  });

  it('una tarjeta se rotula por su corte, venga el resumen (corteId) o el documento (corte)', () => {
    const resumen = { anio: 2026, mes: 1, hasta: '2026-01-15', corteId: 'c1' };
    const documento = { anio: 2026, mes: 1, hasta: '2026-01-15', corte: { id: 'c1' } };
    expect(periodoDeConciliacion(resumen)).toContain('Corte al');
    expect(tituloDeConciliar(documento)).toContain('Conciliar el corte del');
  });
});
