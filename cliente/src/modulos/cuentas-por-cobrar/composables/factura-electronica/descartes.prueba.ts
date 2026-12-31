import { describe, expect, it } from 'vitest';
import type { NotaDeVenta } from '../../servicios/notas-de-venta.api';
import { avisoDeLaBodega, descarteVacio, erroresDelDescarte, resumenDelDescarteDeNota } from './descartes';

const nota = (clase: NotaDeVenta['clase']) => ({ clase }) as NotaDeVenta;

describe('«No la voy a repetir»', () => {
  it('advierte según lo que se deja de emitir', () => {
    expect(resumenDelDescarteDeNota(nota('debito'))).toContain('paga IVA');
    expect(resumenDelDescarteDeNota(nota('rebaja'))).toContain('seguirá debiendo el total');
  });

  it('con la mercadería ya en la bodega avisa que lo correcto es repetir la nota', () => {
    expect(avisoDeLaBodega({ ...descarteVacio(), mercaderiaEnBodega: 'si' })).toContain('repetir la nota');
    expect(avisoDeLaBodega({ ...descarteVacio(), mercaderiaEnBodega: 'no' })).toBeNull();
  });

  it('pide motivo y, en una devolución, contestar por la bodega', () => {
    expect(Object.keys(erroresDelDescarte(descarteVacio(), true))).toEqual(['motivo', 'mercaderiaEnBodega']);
    expect(erroresDelDescarte({ motivo: 'Ya no la quiere', mercaderiaEnBodega: '' }, false)).toEqual({});
  });
});
