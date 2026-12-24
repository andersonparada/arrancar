import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  datosDeSaldoInicial,
  edicionDeSaldoInicial,
  erroresDeSaldoInicial,
  OPCIONES_DE_TIPO_INICIAL,
  saldoInicialVacio,
  tituloDeSaldoInicial,
} from './edicion-de-saldo-inicial';

const INICIO = '2026-01-01';
const factura = {
  ...saldoInicialVacio('c1'),
  numero: ' 123 ',
  serie: 'A',
  fechaEmision: '2025-12-01',
  total: '100.00',
  saldoPendiente: '40',
};

beforeEach(() => setActivePinia(createPinia()));

describe('la edición de un saldo inicial', () => {
  it('envía solo lo que lleva un documento', () => {
    expect(datosDeSaldoInicial({ ...factura, vencimiento: '2025-12-30' })).toEqual({
      clienteId: 'c1',
      tipo: 'factura',
      serie: 'A',
      numero: '123',
      fechaEmision: '2025-12-01',
      vencimiento: '2025-12-30',
      total: '100.00',
      saldoPendiente: '40',
    });
  });

  it('un saldo a favor no lleva número, total ni vencimiento; una nota no vence', () => {
    const elegido = { ...factura, tipo: 'saldo_a_favor' as const, claseDelSaldoAFavor: 'cobro' as const };
    const favor = datosDeSaldoInicial({ ...elegido, vencimiento: '2025-12-30', anticipoDe: 'ninguno' });
    expect(favor).toEqual({
      clienteId: 'c1',
      tipo: 'saldo_a_favor',
      fechaEmision: '2025-12-01',
      saldoPendiente: '40',
      claseDelSaldoAFavor: 'cobro',
      anticipoDe: 'ninguno',
    });
    expect(datosDeSaldoInicial({ ...factura, tipo: 'nota_de_credito', vencimiento: '2025-12-30' })).not.toHaveProperty(
      'vencimiento',
    );
  });

  it('dice qué corregir', () => {
    expect(erroresDeSaldoInicial(factura, INICIO)).toEqual({});
    const errores = erroresDeSaldoInicial(
      { ...factura, numero: '', fechaEmision: INICIO, saldoPendiente: '101' },
      INICIO,
    );
    expect(Object.keys(errores).sort()).toEqual(['fechaEmision', 'numero', 'saldoPendiente']);
    expect(Object.keys(erroresDeSaldoInicial(saldoInicialVacio(), INICIO)).sort()).toEqual([
      'clienteId',
      'fechaEmision',
      'numero',
      'saldoPendiente',
      'total',
    ]);
  });

  it('un saldo a favor exige decir qué documento se entregará', () => {
    const favor = { ...factura, tipo: 'saldo_a_favor' as const };
    expect(erroresDeSaldoInicial(favor, INICIO)).toHaveProperty('claseDelSaldoAFavor');
    expect(
      erroresDeSaldoInicial({ ...favor, claseDelSaldoAFavor: 'pago_de_control', anticipoDe: 'ninguno' }, INICIO),
    ).toEqual({});
  });

  it('abre una corrección con lo guardado y la titula por su documento', () => {
    const guardado = {
      id: 's1',
      tipo: 'factura' as const,
      clienteId: 'c1',
      clienteNombre: 'Ana',
      serie: null,
      numero: '9',
      referencia: null,
      fechaEmision: '2025-12-01',
      vencimiento: null,
      total: '10.00',
      saldoPendiente: '5.00',
      saldoActual: '5.00',
      contrasenaDelCliente: null,
      fechaDeContrasena: null,
      fechaProbableDePago: null,
      claseDelSaldoAFavor: null,
      anticipoDe: null,
      fechaPactadaDePrestacion: null,
      autorizacionDelAnticipo: null,
      serieDelAnticipo: null,
      numeroDelAnticipo: null,
    };
    expect(edicionDeSaldoInicial(guardado)).toMatchObject({ id: 's1', serie: '', numero: '9', saldoPendiente: '5.00' });
    expect(tituloDeSaldoInicial(guardado)).toBe('Factura 9');
  });

  it('ofrece los tipos por nombre', () => {
    const textos = OPCIONES_DE_TIPO_INICIAL.map(({ texto }) => texto);
    expect(textos).toEqual([...textos].sort((a, b) => a.localeCompare(b, 'es')));
  });
});

describe('el anticipo de un saldo a favor', () => {
  const favor = {
    ...factura,
    tipo: 'saldo_a_favor' as const,
    claseDelSaldoAFavor: 'cobro' as const,
  };

  it('no viene respondido y hay que responderlo', () => {
    expect(favor.anticipoDe).toBeNull();
    expect(erroresDeSaldoInicial(favor, INICIO)).toMatchObject({ anticipoDe: 'Diga si es un anticipo.' });
  });

  it('al corregir uno guardado como «ninguno» se vuelve a pedir; uno de bien o de servicio conserva su respuesta', () => {
    const guardado = {
      id: 's2',
      tipo: 'saldo_a_favor' as const,
      clienteId: 'c1',
      clienteNombre: 'Ana',
      serie: null,
      numero: null,
      referencia: null,
      fechaEmision: '2025-12-01',
      vencimiento: null,
      total: '1500.00',
      saldoPendiente: '1500.00',
      saldoActual: '1500.00',
      contrasenaDelCliente: null,
      fechaDeContrasena: null,
      fechaProbableDePago: null,
      claseDelSaldoAFavor: 'cobro' as const,
      anticipoDe: 'ninguno' as const,
      fechaPactadaDePrestacion: null,
      autorizacionDelAnticipo: null,
      serieDelAnticipo: null,
      numeroDelAnticipo: null,
    };
    const edicion = edicionDeSaldoInicial(guardado);
    expect(edicion.anticipoDe).toBeNull();
    expect(erroresDeSaldoInicial(edicion, INICIO)).toEqual({ anticipoDe: 'Diga si es un anticipo.' });
    expect(edicionDeSaldoInicial({ ...guardado, anticipoDe: 'bien' }).anticipoDe).toBe('bien');
    expect(edicionDeSaldoInicial({ ...guardado, anticipoDe: 'servicio' }).anticipoDe).toBe('servicio');
  });

  it('el de un servicio pide la fecha pactada y la envía; los demás no la envían', () => {
    const servicio = { ...favor, anticipoDe: 'servicio' as const };
    expect(erroresDeSaldoInicial(servicio, INICIO)).toHaveProperty('fechaPactadaDePrestacion');
    const conFecha = { ...servicio, fechaPactadaDePrestacion: '2025-12-20' };
    expect(erroresDeSaldoInicial(conFecha, INICIO)).toEqual({});
    expect(datosDeSaldoInicial(conFecha)).toMatchObject({
      anticipoDe: 'servicio',
      fechaPactadaDePrestacion: '2025-12-20',
    });
    expect(datosDeSaldoInicial({ ...conFecha, anticipoDe: 'bien' })).not.toHaveProperty('fechaPactadaDePrestacion');
  });
});
