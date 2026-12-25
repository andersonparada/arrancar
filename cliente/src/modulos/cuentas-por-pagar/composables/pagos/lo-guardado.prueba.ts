import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  erroresConLoGuardado,
  erroresDelServidorConLoGuardado,
  puedePagarConLoGuardado,
  resumenConLoGuardado,
  solicitudConLoGuardado,
} from './lo-guardado';
import { avisoDeMonedaExtranjera, conLosCargos, proveedorDelReparto } from './reparto-de-efectivo';
import { cargoDeEjemplo, datosDeEjemplo } from './ejemplos-de-pago';

const HOY = '2026-12-25';

function proveedorListo(fecha = HOY) {
  const proveedor = proveedorDelReparto({ proveedorId: 'p1', nombre: 'Agro', nit: null } as never, fecha);
  conLosCargos(proveedor, datosDeEjemplo([cargoDeEjemplo('f1', { fechaDeEmision: '2026-12-01' })]), null);
  return proveedor;
}

const con = (permisos: string[], modulo = true) => ({
  puede: (permiso: string) => permisos.includes(permiso),
  moduloActivo: () => modulo,
});

beforeEach(() => setActivePinia(createPinia()));

describe('a quién se le ofrece pagar con el dinero guardado', () => {
  const ambos = ['cuentas-por-pagar.pagos.pagar-en-efectivo', 'cuentas-por-cobrar.salidas-de-valores.crear'];

  it('hacen falta los dos permisos y el módulo que guarda el dinero', () => {
    expect(puedePagarConLoGuardado(con(ambos))).toBe(true);
    expect(puedePagarConLoGuardado(con(ambos, false))).toBe(false);
    expect(puedePagarConLoGuardado(con([ambos[0]!]))).toBe(false);
    expect(puedePagarConLoGuardado(con([ambos[1]!]))).toBe(false);
  });
});

describe('pago con el dinero guardado', () => {
  it('los textos de un solo proveedor no hablan de repartos ni de quitarlo', () => {
    const proveedor = proveedorListo();
    proveedor.pedirMotivo = true;
    expect(erroresConLoGuardado(proveedor, '', HOY)['proveedor.p1.motivoSinBancarizar']).toBe(
      'Escriba por qué se paga en efectivo sobre el umbral, o pague con cheque.',
    );
    conLosCargos(proveedor, datosDeEjemplo([cargoDeEjemplo('u', { moneda: 'USD' })]), null);
    expect(avisoDeMonedaExtranjera(proveedor, true)).toContain('no se paga aquí');
    expect(avisoDeMonedaExtranjera(proveedor, true)).not.toContain('reparto');
  });

  it('manda el pago sin diferencias, con el motivo y la clave', () => {
    const solicitud = solicitudConLoGuardado(proveedorListo(), '  ', 'clave-1');
    expect(solicitud).toMatchObject({ proveedorId: 'p1', fecha: HOY, motivo: null, claveDeIdempotencia: 'clave-1' });
    expect(solicitud.aplicaciones).toHaveLength(1);
    expect(solicitud).not.toHaveProperty('diferencias');
  });

  it('con fecha anterior pide el motivo; con la de hoy no', () => {
    expect(erroresConLoGuardado(proveedorListo(), '', HOY)).toEqual({});
    expect(erroresConLoGuardado(proveedorListo('2026-12-20'), '', HOY)).toHaveProperty('motivo');
    expect(erroresConLoGuardado(proveedorListo('2026-12-20'), 'Salió el 20', HOY)).toEqual({});
  });

  it('sin ningún monto dice qué hacer, sin hablar de repartos', () => {
    const proveedor = proveedorListo();
    proveedor.edicion.montos = {};
    expect(erroresConLoGuardado(proveedor, '', HOY)['proveedor.p1.sinMonto']).toBe(
      'Escriba el monto de al menos un documento.',
    );
  });

  it('el resumen dice a quién, cuánto y que si no alcanza no se guarda nada', () => {
    const resumen = resumenConLoGuardado(proveedorListo());
    expect(resumen).toContain('Agro');
    expect(resumen).toContain('Si no alcanza, no se guarda nada.');
  });

  it('lleva los errores del servidor a su documento, a su campo y al motivo', () => {
    const errores = erroresDelServidorConLoGuardado(
      { 'aplicaciones.0.monto': 'Demasiado.', fecha: 'Antes.', motivo: 'Falta.' },
      proveedorListo(),
      false,
    );
    expect(errores).toEqual({ 'monto.f1': 'Demasiado.', 'proveedor.p1.fecha': 'Antes.', motivo: 'Falta.' });
  });

  it('un bloqueo de bancarización se queda en el proveedor y, con permiso, pide el motivo', () => {
    const proveedor = proveedorListo();
    const errores = erroresDelServidorConLoGuardado({ motivoSinBancarizar: 'Pasa del umbral.' }, proveedor, true);
    expect(errores).toEqual({});
    expect(proveedor).toMatchObject({ bloqueo: 'Pasa del umbral.', pedirMotivo: true });
  });
});
