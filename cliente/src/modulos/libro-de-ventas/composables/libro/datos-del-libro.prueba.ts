import { describe, expect, it } from 'vitest';
import type { FilaDelLibro, ResumenDelLibro } from '../../servicios/libro.api';
import {
  documentosPorTipo,
  esNegativo,
  filaResta,
  llevaDebitoFiscal,
  nombreDelTipoDte,
  numeroDeDocumento,
  opcionesDePeriodoDelLibro,
  periodoAnterior,
  repartoDeColumnas,
  textoDeAnulados,
} from './datos-del-libro';

const fila = (cambios: Partial<FilaDelLibro>) =>
  ({ total: '10.00', anulado: false, esAnexo: false, ...cambios }) as FilaDelLibro;

describe('períodos del libro', () => {
  it('el período por omisión es el mes anterior, y en enero, diciembre del año pasado', () => {
    expect(periodoAnterior(new Date(2026, 9, 20))).toBe('2026-09');
    expect(periodoAnterior(new Date(2026, 0, 5))).toBe('2025-12');
  });

  it('ofrece 36 meses desde el actual y agrega uno antiguo para que tenga etiqueta', () => {
    const opciones = opcionesDePeriodoDelLibro(new Date(2026, 9, 20), '2020-01');
    expect(opciones).toHaveLength(37);
    expect(opciones[0]).toEqual({ valor: '2026-10', texto: 'Octubre de 2026' });
    expect(opciones.at(-1)?.valor).toBe('2020-01');
  });
});

describe('formas de mostrar', () => {
  it('un monto es negativo solo si tiene signo y no es cero', () => {
    expect(esNegativo('-5.00')).toBe(true);
    expect(esNegativo('-0.00')).toBe(false);
    expect(esNegativo('5.00')).toBe(false);
  });

  it('el número lleva la serie cuando la hay', () => {
    expect(numeroDeDocumento({ serie: 'A', numero: '12' })).toBe('A-12');
    expect(numeroDeDocumento({ serie: null, numero: '12' })).toBe('12');
  });

  it('el tipo se nombra por su familia; uno desconocido sale tal cual y sin tipo avisa', () => {
    expect(nombreDelTipoDte('NCRE')).toBe('Nota de crédito');
    expect(nombreDelTipoDte('FACT')).toBe('Factura');
    expect(nombreDelTipoDte('XXXX')).toBe('XXXX');
    expect(nombreDelTipoDte(null)).toBe('Sin código de la SAT');
  });

  it('solo restan las notas de crédito vigentes y fuera del anexo', () => {
    expect(filaResta(fila({ total: '-5.00' }))).toBe(true);
    expect(filaResta(fila({ total: '-5.00', esAnexo: true }))).toBe(false);
    expect(filaResta(fila({ total: '-5.00', anulado: true }))).toBe(false);
    expect(filaResta(fila({}))).toBe(false);
  });

  it('reparte las columnas en texto y dinero', () => {
    const reparto = repartoDeColumnas({
      columnas: [
        { titulo: 'Nº', campo: 'numeroDeFila', esTexto: true },
        { titulo: 'Total', campo: 'total', esTexto: false },
      ],
    });
    expect(reparto.cantidadDeTexto).toBe(1);
    expect(reparto.dinero.map((c) => c.campo)).toEqual(['total']);
  });

  it('el débito fiscal es solo del libro general', () => {
    expect(llevaDebitoFiscal({ tipoDeLibro: 'general' })).toBe(true);
    expect(llevaDebitoFiscal({ tipoDeLibro: 'de_ingresos' })).toBe(false);
  });

  it('cuenta los anulados en singular y plural', () => {
    expect(textoDeAnulados(0)).toBeNull();
    expect(textoDeAnulados(1)).toBe('1 documento anulado');
    expect(textoDeAnulados(3)).toBe('3 documentos anulados');
  });
});

describe('documentos por tipo', () => {
  it('van en orden de nombre y conservan cantidad y monto', () => {
    const resumen = {
      porTipoDte: [
        { tipoDte: 'NCRE', cantidad: 1, total: '-5.00' },
        { tipoDte: 'FACT', cantidad: 4, total: '100.00' },
        { tipoDte: null, cantidad: 1, total: '1.00' },
      ],
    } as ResumenDelLibro;
    expect(documentosPorTipo(resumen).map((l) => [l.texto, l.cantidad])).toEqual([
      ['Factura', 4],
      ['Nota de crédito', 1],
      ['Sin código de la SAT', 1],
    ]);
  });
});
