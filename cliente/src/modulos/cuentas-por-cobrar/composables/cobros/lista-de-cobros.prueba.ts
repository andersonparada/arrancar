import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { CobroResumen } from '../../servicios/tipos-de-cobros';
import { detallesDeLaFicha } from './ficha-de-cobro';
import {
  cantidadDeFiltrosDeCobros,
  consultaDeCobros,
  detallesDelCobro,
  filtrosInicialesDeCobros,
  marcaDelCobro,
  paginasDeCobros,
  textoDelMedioConReferencia,
  tieneRecibo,
  tituloDelCobro,
} from './lista-de-cobros';

// Los formatos de fecha y monto leen la sesión (Pinia).
beforeEach(() => setActivePinia(createPinia()));

const cobro = (cambios: Partial<CobroResumen> = {}): CobroResumen => ({
  id: 'c1',
  clienteId: 'cl1',
  clienteNombre: 'Finca La Esperanza',
  numero: 7,
  numeroImpreso: 'R-0007',
  forma: 'deposito',
  medio: 'cheque',
  fecha: '2026-11-20',
  monto: '850.00',
  movimientoId: null,
  referencia: '4521',
  bancoDelCheque: 'Banrural',
  estado: 'vigente',
  anticipo: null,
  depositoDeEfectivoId: null,
  registradoPor: null,
  aplicado: '850.00',
  retenido: '0.00',
  devuelto: '0.00',
  saldoAFavor: '0.00',
  grupoDePagoId: null,
  rechazo: null,
  ...cambios,
});

describe('lista de cobros', () => {
  it('un cheque rechazado dice en la tarjeta cuándo y por qué', () => {
    const rechazo = { fecha: '2026-12-01', motivo: 'Sin fondos', movimientoId: null };
    const detalles = detallesDelCobro(cobro({ estado: 'rechazado', rechazo }));
    expect(detalles.at(-1)?.valor).toContain('Sin fondos');
  });

  it('al abrir no manda filtros vacíos', () => {
    const consulta = consultaDeCobros(filtrosInicialesDeCobros(), 1);
    expect(consulta).toEqual({ pagina: 1, limite: 50 });
    expect(cantidadDeFiltrosDeCobros(filtrosInicialesDeCobros())).toBe(0);
  });

  it('manda y cuenta lo que se eligió', () => {
    const filtros = { ...filtrosInicialesDeCobros(), clienteId: 'cl1', forma: 'directo' as const, desde: '2026-11-01' };
    expect(consultaDeCobros(filtros, 3)).toMatchObject({
      clienteId: 'cl1',
      forma: 'directo',
      desde: '2026-11-01',
      pagina: 3,
    });
    expect(cantidadDeFiltrosDeCobros(filtros)).toBe(3);
  });

  it('calcula las páginas con al menos una', () => {
    expect(paginasDeCobros(0)).toBe(1);
    expect(paginasDeCobros(51)).toBe(2);
  });

  it('titula con el número del recibo o, si falta, el correlativo', () => {
    expect(tituloDelCobro(cobro())).toBe('Recibo R-0007');
    expect(tituloDelCobro(cobro({ numeroImpreso: null }))).toBe('Recibo 7');
  });

  it('la mitad de una compensación no tiene recibo y lleva su número', () => {
    const compensado = cobro({ forma: 'compensacion', medio: null, numeroImpreso: null, referencia: '3/2027' });
    expect(tieneRecibo(compensado)).toBe(false);
    expect(tituloDelCobro(compensado)).toBe('Compensación 3/2027');
    expect(tieneRecibo(cobro())).toBe(true);
    const ficha = detallesDeLaFicha(compensado, true);
    expect(ficha).toContainEqual({ etiqueta: 'Compensación', valor: '3/2027' });
    expect(ficha.map(({ etiqueta }) => etiqueta)).not.toContain('Monto recibido');
  });

  it('dice el medio con su referencia y «Sin dinero» si no hay', () => {
    expect(textoDelMedioConReferencia(cobro())).toBe('Cheque 4521');
    expect(textoDelMedioConReferencia(cobro({ medio: null, referencia: null }))).toBe('Sin dinero');
  });

  it('en la tarjeta, retenciones y saldo a favor solo salen si hay', () => {
    expect(detallesDelCobro(cobro()).map(({ etiqueta }) => etiqueta)).not.toContain('Retenciones');
    const etiquetas = detallesDelCobro(cobro({ retenido: '15.00', saldoAFavor: '10.00' })).map(
      ({ etiqueta }) => etiqueta,
    );
    expect(etiquetas).toEqual(expect.arrayContaining(['Retenciones', 'Queda a favor']));
  });

  it('marca lo que no es normal', () => {
    expect(marcaDelCobro(cobro())).toBeUndefined();
    expect(marcaDelCobro(cobro({ estado: 'anulado' }))).toBe('Anulado');
    const anticipo = {
      naturaleza: 'bien' as const,
      referenciaDeContrato: null,
      fechaPactadaDePrestacion: null,
      autorizacionFel: null,
      serie: null,
      numero: null,
    };
    expect(marcaDelCobro(cobro({ anticipo }))).toBe('Anticipo');
    const efectivo = { forma: 'directo' as const, medio: 'efectivo' as const };
    expect(marcaDelCobro(cobro(efectivo))).toBe('Por depositar');
    expect(marcaDelCobro(cobro({ ...efectivo, depositoDeEfectivoId: 'd1' }))).toBeUndefined();
  });
});
