import { describe, expect, it } from 'vitest';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { PagoNoCuadra, VentaInvalida } from './errores-de-ventas.js';
import { MedioDePago, type PropiedadesDeMedioDePago } from './medio-de-pago.js';
import { revisarPagos, type PagoPedido } from './pagos-de-venta.js';

const empresa = Identificador.nuevo<'Empresa'>();

const medio = (
  nombre: string,
  datos: { esEfectivo?: boolean; pideReferencia?: boolean; activo?: boolean; clave?: 'efectivo' | 'cheque' | null },
): PropiedadesDeMedioDePago =>
  MedioDePago.crear(
    empresa,
    {
      nombre,
      esEfectivo: datos.esEfectivo ?? false,
      pideReferencia: datos.pideReferencia ?? false,
      activo: datos.activo ?? true,
    },
    datos.clave ?? null,
  ).instantanea();

const efectivo = medio('Efectivo', { esEfectivo: true, clave: 'efectivo' });
const cheque = medio('Cheque', { pideReferencia: true, clave: 'cheque' });
const tarjeta = medio('Tarjeta', { pideReferencia: true });
const medios = new Map([efectivo, cheque, tarjeta].map((m) => [m.id.valor, m]));

const pago = (m: PropiedadesDeMedioDePago, monto: string, cambios: Partial<PagoPedido> = {}): PagoPedido => ({
  medioId: m.id.valor,
  monto,
  recibido: null,
  referencia: null,
  bancoDelCheque: null,
  ...cambios,
});

const revisar = (totalEnCentavos: number, pagos: PagoPedido[], disponibles = medios) =>
  revisarPagos({ totalEnCentavos, pagos }, disponibles);

describe('pagos de una venta de contado', () => {
  it('un pago en efectivo cubre el total y calcula el vuelto en el servidor', () => {
    const [revisado] = revisar(8000, [pago(efectivo, '80.00', { recibido: '100.00' })]);

    expect(revisado).toMatchObject({ monto: '80.00', recibido: '100.00', vuelto: '20.00' });
  });

  it('varios medios suman exactamente el total', () => {
    const revisados = revisar(10_000, [pago(efectivo, '40.00'), pago(tarjeta, '60.00', { referencia: 'AUT-123' })]);

    expect(revisados.map((r) => r.monto)).toEqual(['40.00', '60.00']);
  });

  it('una suma distinta del total no cuadra, ni de más ni de menos', () => {
    expect(() => revisar(10_000, [pago(efectivo, '99.99')])).toThrow(PagoNoCuadra);
    expect(() => revisar(10_000, [pago(efectivo, '100.01')])).toThrow(PagoNoCuadra);
    expect(() => revisar(10_000, [])).toThrow(PagoNoCuadra);
  });

  it('un medio inexistente o inactivo, o un monto en cero, se rechaza', () => {
    const inactivo = medio('Viejo', { activo: false });
    const conInactivo = new Map([...medios, [inactivo.id.valor, inactivo]]);

    expect(() => revisar(100, [{ ...pago(efectivo, '1.00'), medioId: crypto.randomUUID() }])).toThrow(VentaInvalida);
    expect(() => revisar(100, [pago(inactivo, '1.00')], conInactivo)).toThrow(VentaInvalida);
    expect(() => revisar(0, [pago(efectivo, '0.00')])).toThrow(VentaInvalida);
  });

  it('lo recibido solo se admite en efectivo y no puede ser menos que el monto', () => {
    expect(() => revisar(100, [pago(efectivo, '1.00', { recibido: '0.50' })])).toThrow(VentaInvalida);
    expect(() => revisar(100, [pago(tarjeta, '1.00', { referencia: 'A', recibido: '2.00' })])).toThrow(VentaInvalida);
  });

  it('un medio que pide referencia la exige; un cheque lleva además el banco y solo él', () => {
    expect(() => revisar(100, [pago(tarjeta, '1.00')])).toThrow(VentaInvalida);
    expect(() => revisar(100, [pago(cheque, '1.00', { referencia: '0012' })])).toThrow(VentaInvalida);
    expect(() => revisar(100, [pago(tarjeta, '1.00', { referencia: 'A', bancoDelCheque: 'Banco' })])).toThrow(
      VentaInvalida,
    );
    const [ok] = revisar(100, [pago(cheque, '1.00', { referencia: '0012', bancoDelCheque: 'Banco' })]);
    expect(ok).toMatchObject({ referencia: '0012', bancoDelCheque: 'Banco' });
  });
});
