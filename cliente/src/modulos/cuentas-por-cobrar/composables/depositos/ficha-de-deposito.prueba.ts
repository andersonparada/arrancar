import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { DepositoDeEfectivo } from '../../servicios/tipos-de-depositos';
import { detalleDeDepositoDelCobro, detallesDeLaFichaDeDeposito } from './ficha-de-deposito';

beforeEach(() => setActivePinia(createPinia()));

const deposito = (cambios: Partial<DepositoDeEfectivo> = {}): DepositoDeEfectivo => ({
  id: 'd1',
  cuentaBancariaId: 'c1',
  cuentaBancariaNombre: 'Monetaria Industrial',
  movimientoId: 'm1',
  fecha: '2026-12-01',
  totalDeRecibos: '150.50',
  montoDepositado: '150.50',
  diferencia: '0.00',
  motivoDeDiferencia: null,
  referencia: 'Boleta 4521',
  montoSinRecibo: '0.00',
  excesoSobreLoGuardado: '0.00',
  sobreElTopeDeHoy: '0.00',
  motivoDeExceso: null,
  reemplazaAId: null,
  motivoDeCorreccion: null,
  estado: 'vigente',
  registradoPor: 'Ana',
  fechaDeAnulacion: null,
  motivoDeAnulacion: null,
  cobroIds: ['a'],
  ...cambios,
});

const etiquetas = (d: DepositoDeEfectivo) => detallesDeLaFichaDeDeposito(d).map((x) => x.etiqueta);

describe('detallesDeLaFichaDeDeposito', () => {
  it('dice a qué cuenta fue el dinero y la boleta', () => {
    const detalles = detallesDeLaFichaDeDeposito(deposito());
    expect(detalles[0]).toEqual({ etiqueta: 'Cuenta donde se depositó', valor: 'Monetaria Industrial' });
    expect(etiquetas(deposito())).toContain('Boleta o referencia');
    expect(etiquetas(deposito())).not.toContain('Diferencia');
  });

  it('muestra la diferencia con su motivo y la anulación', () => {
    const d = deposito({
      diferencia: '-5.00',
      motivoDeDiferencia: 'Faltó un billete',
      estado: 'anulado',
      fechaDeAnulacion: '2026-12-02',
      motivoDeAnulacion: 'Boleta equivocada',
    });
    expect(etiquetas(d)).toEqual(expect.arrayContaining(['Diferencia', 'Motivo de la diferencia', 'Anulado el']));
  });
});

describe('detalleDeDepositoDelCobro', () => {
  it('dice cuándo y en qué cuenta se depositó, o que está por depositar, o nada', () => {
    expect(detalleDeDepositoDelCobro(deposito(), false)?.valor).toContain('Monetaria Industrial');
    expect(detalleDeDepositoDelCobro(null, true)?.valor).toContain('Por depositar');
    expect(detalleDeDepositoDelCobro(null, false)).toBeNull();
  });
});
