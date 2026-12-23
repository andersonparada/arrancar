import { describe, expect, it } from 'vitest';
import type { Ajuste, LineaDeAjuste } from '../../servicios/ajustes.api';
import {
  cambiaUnaRespuesta,
  conRegimenCorregido,
  datosDeFactura,
  erroresDeFactura,
  erroresSinFactura,
  facturaVacia,
  lineasFacturables,
  lineasSinFactura,
  pendientes,
  vuelveAPendiente,
} from './factura-del-faltante';

const factura = (datos: object = {}) => ({
  estado: 'pendiente',
  serieFel: null,
  numeroFel: null,
  autorizacionFel: null,
  porque: null,
  motivo: null,
  resueltaEn: null,
  resueltaPorNombre: null,
  ...datos,
});

const linea = (id: string, datos: object = {}) =>
  ({ id, requiereFactura: true, admiteNoFacturarse: false, factura: factura(), ...datos }) as unknown as LineaDeAjuste;

const anotada = linea('a', {
  factura: factura({ estado: 'anotada', numeroFel: '123', autorizacionFel: 'ABC', resueltaEn: '2026-12-20' }),
});
const ajuste = (lineas: LineaDeAjuste[], datos: object = {}) =>
  ({ estado: 'aprobado', generaDebitoFiscal: true, sinDatosFiscales: false, lineas, ...datos }) as unknown as Ajuste;

describe('factura de los faltantes', () => {
  it('solo se responde por las líneas marcadas de un ajuste aprobado que aplican', () => {
    const corregida = linea('c', { factura: factura({ estado: 'no_aplica' }) });
    const sinMarca = linea('d', { requiereFactura: false });
    const todas = [linea('p'), anotada, corregida, sinMarca];
    expect(lineasFacturables(ajuste(todas)).map((l) => l.id)).toEqual(['p', 'a']);
    expect(lineasFacturables(ajuste(todas, { estado: 'anulado' }))).toEqual([]);
    expect(pendientes(lineasFacturables(ajuste(todas)))).toEqual(['p']);
  });

  it('«No se factura» solo se ofrece en las que el servidor admite', () => {
    const admitida = linea('s', { admiteNoFacturarse: true });
    expect(lineasSinFactura(ajuste([linea('p'), admitida])).map((l) => l.id)).toEqual(['s']);
  });

  it('pide número y autorización, y motivo solo si cambia una respuesta', () => {
    const nueva = { ...facturaVacia(), lineas: ['p'] };
    expect(Object.keys(erroresDeFactura(nueva, [linea('p')]))).toEqual(['numeroFel', 'autorizacionFel']);
    const cambio = { ...facturaVacia(), lineas: ['a'], numeroFel: '999', autorizacionFel: 'ABC' };
    expect(Object.keys(erroresDeFactura(cambio, [anotada]))).toEqual(['motivo']);
    const igual = { ...cambio, numeroFel: '123', autorizacionFel: 'abc' };
    expect(cambiaUnaRespuesta(igual, [anotada])).toBe(false);
  });

  it('con todo vacío vuelve a «Pendiente», con motivo', () => {
    const vacia = { ...facturaVacia(), lineas: ['a'] };
    expect(vuelveAPendiente(vacia, [anotada])).toBe(true);
    expect(Object.keys(erroresDeFactura(vacia, [anotada]))).toEqual(['motivo']);
    expect(datosDeFactura({ ...vacia, motivo: ' error ' })).toMatchObject({ numeroFel: null, motivo: 'error' });
  });

  it('«No se factura» pide líneas y motivo', () => {
    expect(Object.keys(erroresSinFactura({ abierta: true, lineas: [], motivo: ' ' }))).toEqual(['lineas', 'motivo']);
  });

  it('avisa si hoy los datos fiscales dicen que sí había débito', () => {
    const porRegimen = linea('r', { factura: factura({ porque: 'sin_debito_fiscal' }) });
    expect(conRegimenCorregido(ajuste([porRegimen]), porRegimen)).toBe(true);
    expect(conRegimenCorregido(ajuste([porRegimen], { generaDebitoFiscal: false }), porRegimen)).toBe(false);
  });
});
