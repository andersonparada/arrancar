import { describe, expect, it } from 'vitest';
import type { FichaDeDocumento } from '../../servicios/documentos.api';
import { rutaParaRecibirEnBodega } from './para-recibir-en-bodega';

const ficha = (datos: Partial<FichaDeDocumento> = {}) =>
  ({
    ...{ estado: 'vigente', tipo: 'factura_pequeno_contribuyente', numero: '123' },
    lineas: [{ esInventario: true }],
    ...datos,
  }) as FichaDeDocumento;

describe('ir a recibir en bodega desde la ficha de la factura', () => {
  it('lleva a «Por recibir» buscando la factura', () => {
    expect(rutaParaRecibirEnBodega(ficha())).toEqual({ name: 'inventarios.por-recibir', query: { buscar: '123' } });
  });

  it('no se ofrece sin mercadería, anulada ni en una nota', () => {
    expect(rutaParaRecibirEnBodega(ficha({ lineas: [{ esInventario: false }] as never }))).toBeNull();
    expect(rutaParaRecibirEnBodega(ficha({ estado: 'anulado' }))).toBeNull();
    expect(rutaParaRecibirEnBodega(ficha({ tipo: 'nota_de_credito' }))).toBeNull();
  });
});
