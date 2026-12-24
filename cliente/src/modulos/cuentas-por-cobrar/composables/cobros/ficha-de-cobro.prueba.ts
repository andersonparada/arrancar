import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { CobroResumen } from '../../servicios/tipos-de-cobros';
import { detallesDeLaFicha } from './ficha-de-cobro';

beforeEach(() => setActivePinia(createPinia()));

const cobro = (cambios: Partial<CobroResumen> = {}): CobroResumen => ({
  id: 'c1',
  clienteId: 'cl1',
  clienteNombre: 'Finca La Esperanza',
  numero: 1,
  numeroImpreso: 'R-1',
  forma: 'directo',
  medio: 'efectivo',
  fecha: '2026-11-20',
  monto: '100.00',
  movimientoId: null,
  referencia: null,
  bancoDelCheque: null,
  estado: 'vigente',
  anticipo: null,
  depositoDeEfectivoId: null,
  registradoPor: 'Ana',
  aplicado: '100.00',
  retenido: '0.00',
  devuelto: '0.00',
  saldoAFavor: '0.00',
  grupoDePagoId: null,
  rechazo: null,
  ...cambios,
});

const etiquetas = (c: CobroResumen) => detallesDeLaFicha(c, true).map(({ etiqueta }) => etiqueta);

describe('ficha de un cobro', () => {
  it('muestra los datos básicos y quién lo registró', () => {
    expect(etiquetas(cobro())).toEqual([
      'Cliente',
      'Fecha',
      'Estado',
      'Forma',
      'Medio',
      'Monto recibido',
      'Aplicado a facturas',
      'Registrado por',
    ]);
  });

  it('la cuenta de apertura dice que su monto se da por cobrado sin dinero', () => {
    const lista = etiquetas(cobro({ forma: 'cuenta_de_apertura', medio: null }));
    expect(lista).toContain('Monto dado por cobrado (sin dinero)');
    expect(lista).not.toContain('Monto recibido');
  });

  it('suma retenciones, saldo a favor y banco solo si los hay', () => {
    const lista = etiquetas(cobro({ retenido: '12.00', saldoAFavor: '5.00', bancoDelCheque: 'Banrural' }));
    expect(lista).toEqual(expect.arrayContaining(['Retenciones', 'Queda a favor', 'Banco del cheque']));
  });

  it('un cheque rechazado muestra cuándo, por qué y qué pasó en el banco', () => {
    const rechazo = { fecha: '2026-12-01', motivo: 'Sin fondos', movimientoId: null };
    const detalles = detallesDeLaFicha(cobro({ estado: 'rechazado', rechazo }), true);
    expect(detalles.find(({ etiqueta }) => etiqueta === 'Motivo del rechazo')?.valor).toBe('Sin fondos');
    expect(detalles.find(({ etiqueta }) => etiqueta === 'Débito en el banco')?.valor).toBe('No se anotó');
  });

  it('sin cuentas bancarias solo habla del débito si ya se anotó', () => {
    const rechazado = (movimientoId: string | null) =>
      cobro({ estado: 'rechazado', rechazo: { fecha: '2026-12-01', motivo: 'Sin fondos', movimientoId } });
    const conEtiqueta = (c: CobroResumen) => detallesDeLaFicha(c, false).map(({ etiqueta }) => etiqueta);
    expect(conEtiqueta(rechazado(null))).not.toContain('Débito en el banco');
    expect(conEtiqueta(rechazado('m1'))).toContain('Débito en el banco');
  });

  it('un anticipo de servicio muestra contrato, fecha pactada y recibo de anticipo', () => {
    const anticipo = {
      naturaleza: 'servicio' as const,
      referenciaDeContrato: 'C-1',
      fechaPactadaDePrestacion: '2027-02-01',
      autorizacionFel: 'AUT',
      serie: 'S',
      numero: '9',
    };
    const detalles = detallesDeLaFicha(cobro({ anticipo }), true);
    expect(detalles.find(({ etiqueta }) => etiqueta === 'Anticipo por')?.valor).toBe('Un servicio');
    expect(detalles.find(({ etiqueta }) => etiqueta === 'Recibo de anticipo')?.valor).toBe('S-9');
    expect(etiquetas(cobro({ anticipo }))).toEqual(expect.arrayContaining(['Contrato', 'Fecha pactada']));
  });
});
