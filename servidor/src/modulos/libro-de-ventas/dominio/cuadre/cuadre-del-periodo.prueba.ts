import { describe, expect, it } from 'vitest';
import { armarElCuadre, type DteConDocumento, type DteDelCuadre, type LecturaDelCuadre } from './cuadre-del-periodo.js';

const dte = (cambios: Partial<DteDelCuadre> = {}): DteDelCuadre => ({
  id: 'd1',
  autorizacionFel: 'a1',
  tipoDte: 'FACT',
  serie: 'A',
  numero: '1',
  fechaEmision: '2026-10-10',
  nombreReceptor: 'Cliente',
  total: 11200,
  iva: 1200,
  estado: 'pendiente',
  motivoDeDescarte: null,
  motivoDeBloqueo: null,
  anuladoEnLaSatEl: null,
  ...cambios,
});

const conDocumento = (cambios: Partial<DteConDocumento> = {}): DteConDocumento => ({
  ...dte({ estado: 'registrado' }),
  documentoId: 'doc1',
  totalDelLibro: 11200,
  ivaDelLibro: 1200,
  ...cambios,
});

const vacia = { filas: [], total: 0 };

const lectura = (cambios: Partial<LecturaDelCuadre> = {}): LecturaDelCuadre => ({
  periodo: '2026-10-01',
  dteDelMes: 5,
  ultimaImportacion: '2026-12-01',
  declarado: false,
  vencimientoDeLaDeclaracion: '2026-11-30',
  sinRegistrar: vacia,
  anuladosEnLaSat: vacia,
  montosDistintos: vacia,
  sinDte: vacia,
  deOtroMes: [],
  ...cambios,
});

describe('armarElCuadre', () => {
  it('sin diferencias y con un archivo definitivo cuadra y no avisa', () => {
    const cuadre = armarElCuadre(lectura());

    expect(cuadre).toMatchObject({ hayCarga: true, cuadra: true, importacionNoDefinitiva: false, avisos: [] });
  });

  it('sin nada importado del mes no cuadra, no lista documentos sin DTE y pide subir el archivo', () => {
    const sinDte = { filas: [], total: 3 };

    const cuadre = armarElCuadre(lectura({ dteDelMes: 0, ultimaImportacion: null, sinDte }));

    expect(cuadre).toMatchObject({ hayCarga: false, cuadra: false, sinDte: { total: 0 } });
    expect(cuadre.avisos).toEqual([expect.stringContaining('suba el archivo de la SAT')]);
  });

  it('un archivo subido antes del vencimiento (o el mismo día) no es definitivo', () => {
    const antes = armarElCuadre(lectura({ ultimaImportacion: '2026-11-20' }));
    const mismoDia = armarElCuadre(lectura({ ultimaImportacion: '2026-11-30' }));

    expect(antes.importacionNoDefinitiva).toBe(true);
    expect(mismoDia.importacionNoDefinitiva).toBe(true);
    expect(antes.avisos[0]).toContain('20/11/2026');
    expect(antes.avisos[0]).toContain('30/11/2026');
  });

  it('un anulado en la SAT de un mes declarado lleva «rectificar»; en uno abierto, no', () => {
    const anulados = { filas: [conDocumento({ anuladoEnLaSatEl: '2026-11-05' })], total: 1 };

    const abierto = armarElCuadre(lectura({ anuladosEnLaSat: anulados }));
    const declarado = armarElCuadre(lectura({ anuladosEnLaSat: anulados, declarado: true }));

    expect(abierto.anuladosEnLaSat.filas[0]?.rectificar).toBe(false);
    expect(declarado.anuladosEnLaSat.filas[0]?.rectificar).toBe(true);
    expect(abierto.cuadra).toBe(false);
    expect(abierto.avisos).toEqual([]);
    expect(declarado.avisos).toEqual([expect.stringContaining('rectifique ese mes')]);
  });

  it('cualquier lista con filas hace que no cuadre', () => {
    const una = {
      filas: [{ ...dte(), razon: 'por_registrar' as const, documentoId: null, periodoDelLibro: null }],
      total: 1,
    };

    expect(armarElCuadre(lectura({ sinRegistrar: una })).cuadra).toBe(false);
    expect(armarElCuadre(lectura({ montosDistintos: { filas: [conDocumento()], total: 1 } })).cuadra).toBe(false);
  });
});
