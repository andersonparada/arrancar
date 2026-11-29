import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  cantidadDeFiltrosDeConstancias,
  consultaDeConstancias,
  detallesDeConstancia,
  faltaElArchivo,
  filtrosDeConstanciasIniciales,
  ayudaDeAnulacionDeConstancia,
  resumenDeAnulacionDeConstancia,
  textoDeSubir,
  textoDelArchivo,
  tituloDeConstancia,
} from './datos-de-constancias';
import { constanciaRecibida } from './retenciones.soporte';

beforeEach(() => setActivePinia(createPinia()));

describe('filtros de constancias', () => {
  it('al abrir muestra las vigentes sin filtros contados', () => {
    const filtros = filtrosDeConstanciasIniciales();
    expect(cantidadDeFiltrosDeConstancias(filtros)).toBe(0);
    expect(consultaDeConstancias(filtros)).toEqual({ clienteId: undefined, impuesto: undefined, estado: 'vigente' });
  });

  it('cuenta cada filtro puesto', () => {
    const filtros = { clienteId: 'c1', impuesto: 'isr' as const, estado: 'todos' as const };
    expect(cantidadDeFiltrosDeConstancias(filtros)).toBe(3);
    expect(consultaDeConstancias(filtros)).toEqual(filtros);
  });
});

describe('tarjeta de constancia', () => {
  it('el título dice el impuesto y el número', () => {
    expect(tituloDeConstancia(constanciaRecibida({ impuesto: 'isr', numero: '77' }))).toBe('Constancia de ISR n.º 77');
  });

  it('dice si tiene archivo, si no lo tiene o si es la propia factura especial', () => {
    expect(textoDelArchivo(constanciaRecibida())).toBe('Sin archivo adjunto');
    expect(textoDelArchivo(constanciaRecibida({ tieneArchivo: true }))).toBe('Con archivo');
    expect(textoDelArchivo(constanciaRecibida({ esElDocumento: true }))).toContain('factura especial');
    expect(detallesDeConstancia(constanciaRecibida()).map((d) => d.etiqueta)).toEqual(['Fecha', 'Total', 'Archivo']);
  });

  it('avisa que falta el archivo solo en una constancia vigente de papel', () => {
    expect(faltaElArchivo(constanciaRecibida())).toBe(true);
    expect(faltaElArchivo(constanciaRecibida({ tieneArchivo: true }))).toBe(false);
    expect(faltaElArchivo(constanciaRecibida({ esElDocumento: true }))).toBe(false);
    expect(faltaElArchivo(constanciaRecibida({ estado: 'anulada' }))).toBe(false);
  });

  it('el botón dice subir o reemplazar según haya archivo', () => {
    expect(textoDeSubir({ tieneArchivo: false })).toBe('Subir archivo');
    expect(textoDeSubir({ tieneArchivo: true })).toBe('Reemplazar archivo');
  });
});

describe('anular una constancia', () => {
  it('dice cuántas retenciones quedan sin constancia', () => {
    expect(resumenDeAnulacionDeConstancia(1, '150.00')).toContain('1 retención por');
    expect(resumenDeAnulacionDeConstancia(3, '150.00')).toContain('3 retenciones por');
    expect(resumenDeAnulacionDeConstancia(3, '150.00')).toContain('sin constancia');
  });

  it('en el IVA dice que deja de contar; en el ISR, que sigue contando', () => {
    expect(resumenDeAnulacionDeConstancia(1, '350.00', 'iva')).toContain('no contarán');
    const isr = resumenDeAnulacionDeConstancia(1, '350.00', 'isr');
    expect(isr).toContain('seguirán contando en el ISR');
    expect(isr).not.toContain('no contarán');
    expect(ayudaDeAnulacionDeConstancia('iva')).toContain('deja de contar');
    expect(ayudaDeAnulacionDeConstancia('isr')).not.toContain('deja de contar');
    expect(ayudaDeAnulacionDeConstancia('isr')).toContain('siguen contando');
  });
});
