import { describe, expect, it } from 'vitest';
import type { CargoParaCobrar } from '../../servicios/tipos-de-cobros';
import { edicionInicialDeCobro, retencionNuevaVacia, type EdicionDeCobro } from './edicion-de-cobro';
import { erroresDelCobro } from './errores-del-cobro';

const cargo = (id: string, saldo: string): CargoParaCobrar => ({
  id,
  documentoId: null,
  origen: 'libro_de_ventas',
  tipo: 'factura',
  serie: 'A',
  numero: id,
  fechaEmision: '2026-01-01',
  vencimiento: null,
  total: saldo,
  saldo,
  vencido: false,
});

const edicion = (cambios: Partial<EdicionDeCobro> = {}): EdicionDeCobro => ({
  ...edicionInicialDeCobro('cliente-1'),
  medio: 'transferencia',
  cuentaBancariaId: 'cuenta-1',
  ...cambios,
});

const cargos = [cargo('1', '100.00')];

describe('errores del cobro', () => {
  it('un cobro completo no tiene errores', () => {
    expect(erroresDelCobro(edicion({ aplicado: { '1': '100.00' } }), cargos)).toEqual({});
  });

  it('pide cliente, medio y cuenta del depósito', () => {
    const errores = erroresDelCobro(
      edicion({ clienteId: null, medio: null, cuentaBancariaId: null, monto: '10', naturaleza: 'bien' }),
      cargos,
    );
    expect(Object.keys(errores)).toEqual(expect.arrayContaining(['clienteId', 'medio', 'cuentaBancariaId']));
  });

  it('un cobro directo con cheque pide número y banco', () => {
    const errores = erroresDelCobro(edicion({ forma: 'directo', medio: 'cheque', aplicado: { '1': '10' } }), cargos);
    expect(errores).toHaveProperty('referencia');
    expect(errores).toHaveProperty('bancoDelCheque');
  });

  it('un cobro directo en efectivo no pide referencia', () => {
    expect(erroresDelCobro(edicion({ forma: 'directo', medio: 'efectivo', aplicado: { '1': '10' } }), cargos)).toEqual(
      {},
    );
  });

  it('no deja cobrar más de lo que debe la factura ni importes que no se entienden', () => {
    expect(erroresDelCobro(edicion({ aplicado: { '1': '100.01' } }), cargos)).toHaveProperty(['cargo-1']);
    expect(erroresDelCobro(edicion({ aplicado: { '1': 'abc' }, monto: '5' }), cargos)).toHaveProperty(['cargo-1']);
  });

  it('si falló traer las facturas del cliente no deja registrar el cobro como anticipo', () => {
    const errores = erroresDelCobro(edicion({ monto: '1000', naturaleza: 'bien' }), [], { fallaLaCuenta: true });
    expect(Object.keys(errores)).toEqual(['cargos']);
    expect(errores.cargos).toMatch(/Reintentar/);
  });

  it('sin facturas ni monto dice qué falta', () => {
    expect(erroresDelCobro(edicion(), cargos).aplicaciones).toMatch(/cuánto cobra/);
  });

  it('dinero sin facturas pide si es de un bien o un servicio y, en un servicio, la fecha pactada', () => {
    expect(erroresDelCobro(edicion({ monto: '50' }), cargos)).toHaveProperty('naturaleza');
    expect(erroresDelCobro(edicion({ monto: '50', naturaleza: 'servicio' }), cargos)).toHaveProperty('fechaPactada');
    const completo = edicion({ monto: '50', naturaleza: 'servicio', fechaPactada: '2027-01-01' });
    expect(erroresDelCobro({ ...completo, claseDelSaldo: 'cobro' }, cargos)).toEqual({});
  });

  it('un anticipo pide qué documento se entregará, y con facturas no', () => {
    const anticipo = edicion({ monto: '50', naturaleza: 'bien' });
    expect(Object.keys(erroresDelCobro(anticipo, cargos))).toEqual(['claseDelSaldoAFavor']);
    expect(erroresDelCobro(edicion({ aplicado: { '1': '40' }, monto: '50' }), cargos)).toEqual({});
  });

  it('cobrar a las facturas más de lo recibido se marca en el monto', () => {
    expect(erroresDelCobro(edicion({ monto: '10', aplicado: { '1': '20' } }), cargos)).toHaveProperty('monto');
  });

  it('solo retenciones pide al menos una retención y no revisa medio ni cuenta', () => {
    const base = edicion({ forma: 'solo_retenciones', medio: null, cuentaBancariaId: null });
    expect(erroresDelCobro(base, cargos).aplicaciones).toMatch(/retención/);
    const conRetencion = { ...base, retencionesNuevas: [{ ...retencionNuevaVacia('1'), monto: '15' }] };
    expect(erroresDelCobro(conRetencion, cargos)).toEqual({});
  });
});

describe('monto recibido mal escrito (5N1)', () => {
  it.each(['1950.001', '1000.555', '1.000.50', '-5', '300,00'])(
    '«%s» se explica en su campo, no como «cobra de más»',
    (monto) => {
      const { monto: error } = erroresDelCobro(edicion({ aplicado: { '1': '100.00' }, monto }), cargos);
      expect(error).toBeTruthy();
      expect(error).not.toContain('más de lo que recibió');
    },
  );
});
