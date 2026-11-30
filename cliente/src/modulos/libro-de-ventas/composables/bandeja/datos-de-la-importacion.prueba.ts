import { describe, expect, it } from 'vitest';
import type { LoteDeDte } from '../../servicios/dte-emitidos.api';
import {
  extensionAdmitida,
  hayRechazos,
  lineasDelResumen,
  rechazosRecortados,
  textoDelMotivo,
  titularDelResultado,
} from './datos-de-la-importacion';

const lote = (cambios: Partial<LoteDeDte> = {}): LoteDeDte => ({
  id: 'l1',
  formato: 'xls',
  nombreDelArchivo: 'emitidos.xls',
  emisionDesde: '2026-10-01',
  emisionHasta: '2026-10-31',
  filasLeidas: 10,
  filasNuevas: 8,
  filasActualizadas: 0,
  filasSinCambio: 1,
  filasRechazadas: 1,
  anuladasEnLaSat: 0,
  rechazos: [{ fila: 4, autorizacion: null, motivo: 'total_en_cero', detalle: '0' }],
  encabezadosNoReconocidos: [],
  ...cambios,
});

describe('importar el archivo de la SAT', () => {
  it('admite xls, xlsx y csv sin importar mayúsculas', () => {
    expect(extensionAdmitida('Emitidos.XLS')).toBe(true);
    expect(extensionAdmitida('a.csv')).toBe(true);
    expect(extensionAdmitida('a.pdf')).toBe(false);
  });

  it('explica los motivos conocidos y deja pasar los desconocidos', () => {
    expect(textoDelMotivo('nit_emisor_distinto')).toBe('El emisor no es esta empresa');
    expect(textoDelMotivo('otro')).toBe('otro');
  });

  it('omite del resumen lo que está en cero, salvo los nuevos', () => {
    const etiquetas = lineasDelResumen(lote({ filasSinCambio: 0, filasRechazadas: 0, filasNuevas: 0 })).map(
      (l) => l.etiqueta,
    );
    expect(etiquetas).toEqual(['DTE nuevos en pendientes']);
  });

  it('el titular cuenta bien en singular, plural y archivo vacío', () => {
    expect(titularDelResultado(lote({ filasNuevas: 1 }))).toBe('Se leyeron 10 filas: 1 DTE nuevo.');
    expect(titularDelResultado(lote())).toBe('Se leyeron 10 filas: 8 DTE nuevos.');
    expect(titularDelResultado(lote({ filasLeidas: 0 }))).toBe('El archivo no tenía filas con datos.');
  });

  it('avisa si hay rechazos y si la lista está recortada', () => {
    expect(hayRechazos(lote())).toBe(true);
    expect(rechazosRecortados(lote())).toBe(false);
    expect(rechazosRecortados(lote({ filasRechazadas: 1500 }))).toBe(true);
  });
});
