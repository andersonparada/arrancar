import { describe, expect, it } from 'vitest';
import type { LineaDeCobro, ReciboDeCobro } from '../../servicios/tipos-de-cobros';
import { nombreDelTipo } from '../../textos';
import {
  formaDeRecibirElDinero,
  seccionesDelRecibo,
  textoDeLoQueAmpara,
  textoDelAnticipo,
  totalesDelRecibo,
} from './recibo-de-cobro';

const linea = (monto: string, cambios: Partial<LineaDeCobro> = {}): LineaDeCobro => ({
  id: monto,
  cargoId: 'c',
  documento: 'A-123',
  tipo: 'factura',
  autorizacionFel: null,
  monto,
  vigente: true,
  ...cambios,
});

describe('recibo de cobro', () => {
  it('dice qué factura ampara, con la autorización si la tiene', () => {
    expect(textoDeLoQueAmpara(linea('1'))).toBe('Factura A-123');
    expect(textoDeLoQueAmpara(linea('1', { autorizacionFel: 'ABC-1' }))).toBe('Factura A-123 · autorización ABC-1');
    expect(textoDeLoQueAmpara(linea('1', { tipo: 'XYZ' }))).toBe('Documento A-123');
  });

  it('nombra cada documento como es, nunca por su código', () => {
    const de = (tipo: string, documento: string) => textoDeLoQueAmpara(linea('1', { tipo, documento }));
    expect(de('factura_pequeno_contribuyente', 'A-5')).toBe('Factura de pequeño contribuyente A-5');
    expect(de('nota_de_debito', '3')).toBe('Nota de débito 3');
    expect(de('otro_cargo', '5')).toBe('Otro cargo 5');
    expect(de('comprobante_interno', 'CV-000123')).toBe('No. CV-000123');
  });

  it('la tabla tiene todos los tipos que envía el servidor', () => {
    const tipos = [
      'factura',
      'factura_cambiaria',
      'factura_pequeno_contribuyente',
      'factura_pequeno_contribuyente_electronico',
      'factura_contribuyente_agropecuario',
      'factura_primario_pecuario',
      'nota_de_debito',
      'nota_de_credito',
      'nota_de_abono',
      'otro_cargo',
      'comprobante_interno',
    ];
    expect(tipos.filter((tipo) => nombreDelTipo(tipo) === 'Documento')).toEqual([]);
    expect(nombreDelTipo('FACT')).toBe('Documento');
  });

  it('separa lo pagado, lo retenido y lo perdonado, y no muestra lo que no hubo', () => {
    const pagado = linea('599.50');
    const perdonado = linea('0.50');
    const secciones = seccionesDelRecibo({ aplicaciones: [pagado], retenciones: [], diferencias: [perdonado] });
    expect(secciones).toEqual([
      { titulo: 'Ampara el pago de', lineas: [pagado] },
      { titulo: 'Diferencias que la empresa perdonó (no es dinero recibido)', lineas: [perdonado] },
    ]);
    expect(seccionesDelRecibo({ aplicaciones: [], retenciones: [], diferencias: [] })).toEqual([]);
  });

  it('suma el dinero y las retenciones por separado y luego lo que cubre', () => {
    const totales = totalesDelRecibo({
      aplicaciones: [linea('100.50'), linea('50')],
      retenciones: [{ ...linea('15.25'), retencionRecibidaId: 'r' }],
    });
    expect(totales).toEqual({ dinero: '150.50', retenido: '15.25', cubierto: '165.75', conRetenciones: true });
  });

  it('sin retenciones lo dice para no imprimir la línea', () => {
    expect(totalesDelRecibo({ aplicaciones: [linea('10')], retenciones: [] }).conRetenciones).toBe(false);
  });

  it('describe cómo se recibió el dinero con referencia y banco', () => {
    const recibo = {
      forma: 'deposito',
      medio: 'cheque',
      referencia: '4521',
      bancoDelCheque: 'Banrural',
    } as ReciboDeCobro;
    expect(formaDeRecibirElDinero(recibo)).toBe('Depósito en el banco · Cheque 4521 (Banrural)');
    expect(formaDeRecibirElDinero({ forma: 'solo_retenciones', medio: null } as ReciboDeCobro)).toBe(
      'Solo retenciones',
    );
  });

  it('el anticipo menciona el contrato y el recibo de anticipo', () => {
    const lineas = textoDelAnticipo({
      naturaleza: 'servicio',
      referenciaDeContrato: 'C-9',
      fechaPactadaDePrestacion: '2027-01-01',
      autorizacionFel: 'AUT',
      serie: 'S',
      numero: '4',
    });
    expect(lineas).toEqual([
      'Anticipo por un servicio.',
      'Contrato: C-9.',
      'Recibo de anticipo S-4, autorización AUT.',
    ]);
  });
});
