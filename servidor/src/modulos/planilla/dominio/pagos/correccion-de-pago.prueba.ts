import { describe, expect, it } from 'vitest';
import {
  avisoDelMesDelIsr,
  diaDeEntrega,
  exigirAlgunCambio,
  exigirPagoCorregible,
  fechaAparte,
  seMuevenLosLibros,
} from './correccion-de-pago.js';
import type { PagoDePlanilla } from './datos-de-pago.js';

const pago = { forma: 'efectivo_sin_banco', estado: 'vigente', fecha: '2027-01-11', fechaDeEntrega: null } as never;
const listas = { hayConteoDesde: false, salidaEnLaFecha: true, mesesAbiertos: true };

describe('corregir un pago', () => {
  it('mueve los libros solo sin conteo, con la salida en su fecha y los dos meses abiertos', () => {
    expect(seMuevenLosLibros(listas)).toBe(true);
    expect(seMuevenLosLibros({ ...listas, hayConteoDesde: true })).toBe(false);
    expect(seMuevenLosLibros({ ...listas, salidaEnLaFecha: false })).toBe(false);
    expect(seMuevenLosLibros({ ...listas, mesesAbiertos: false })).toBe(false);
  });

  it('solo se corrige un pago vigente en efectivo y con algún cambio', () => {
    const transferencia = { forma: 'transferencia', estado: 'vigente' } as PagoDePlanilla;
    expect(() => exigirPagoCorregible(transferencia)).toThrow('Solo se corrige');
    const igual = { fechaDeEntrega: '2027-01-11', pagador: 'Caja', constancias: [] };
    const conPagador = { ...(pago as object), pagador: 'Caja' } as PagoDePlanilla;
    expect(() => exigirAlgunCambio(conPagador, igual)).toThrow('No cambió nada');
    expect(() => exigirAlgunCambio(conPagador, { ...igual, pagador: 'Luis' })).not.toThrow();
  });

  it('el día real se guarda aparte solo si difiere del de los libros', () => {
    expect(diaDeEntrega({ fecha: '2027-01-11', fechaDeEntrega: null })).toBe('2027-01-11');
    expect(diaDeEntrega({ fecha: '2027-01-11', fechaDeEntrega: '2027-01-09' })).toBe('2027-01-09');
    expect(fechaAparte('2027-01-11', '2027-01-11')).toBeNull();
    expect(fechaAparte('2027-01-09', '2027-01-11')).toBe('2027-01-09');
  });

  it('avisa del ISR solo cuando cambia de mes, sin mover el IGSS', () => {
    expect(avisoDelMesDelIsr('2027-01-11', '2027-01-09')).toEqual([]);
    const [aviso] = avisoDelMesDelIsr('2027-02-01', '2027-01-30');
    expect(aviso!.detalle).toContain('El dinero se entregó el 30/01/2027: el ISR retenido cuenta en enero.');
    expect(aviso!.detalle).toContain('El IGSS no cambia.');
  });
});
