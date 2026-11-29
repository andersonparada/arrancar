import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { CuadreConLaSat, DteConDocumento, DteDelCuadre, DteSinRegistrar } from '../../servicios/cuadre.api';
import {
  ayudaDeSinRegistrar,
  conteosDelCuadre,
  destinoDeSinRegistrar,
  detallesDeDte,
  detallesDeMontos,
  detallesDeAnulado,
  filasOcultas,
  opcionesDePeriodoDelCuadre,
  tituloDelDte,
} from './detalles-del-cuadre';

const dte: DteDelCuadre = {
  id: 'd1',
  autorizacionFel: 'a1',
  tipoDte: 'FACT',
  serie: 'A',
  numero: '12',
  fechaEmision: '2026-10-10',
  nombreReceptor: 'Cliente',
  total: '1120.00',
  iva: '120.00',
  estado: 'pendiente',
  motivoDeDescarte: null,
  anuladoEnLaSatEl: null,
};
const conDocumento: DteConDocumento = { ...dte, documentoId: 'x', totalDelLibro: '2240.00', ivaDelLibro: '240.00' };
const seccion = <T>(filas: T[] = [], total = filas.length) => ({ filas, total });

// Los detalles dan formato con `formatearFecha` y `formatearMonto`, que leen la sesión (Pinia).
beforeEach(() => setActivePinia(createPinia()));

describe('detalles del cuadre', () => {
  it('titula el DTE con su código, serie y número; sin serie, solo el número', () => {
    expect(tituloDelDte(dte)).toBe('FACT A-12');
    expect(tituloDelDte({ tipoDte: null, serie: null, numero: '7' })).toBe('7');
  });

  it('pone lado a lado lo que dice la SAT y lo que dice el libro', () => {
    const detalles = detallesDeMontos(conDocumento);

    expect(detalles.map((d) => d.etiqueta)).toEqual([
      'Total según la SAT',
      'Total en el libro',
      'IVA según la SAT',
      'IVA en el libro',
    ]);
    expect(detalles[0]!.valor).not.toBe(detalles[1]!.valor);
  });

  it('un anulado sin fecha de anulación lo dice', () => {
    expect(detallesDeAnulado(conDocumento).at(-1)).toEqual({ etiqueta: 'Anulado en la SAT', valor: 'Sin fecha' });
  });

  describe('sin registrar', () => {
    const sinRegistrar = (cambios: Partial<DteSinRegistrar>): DteSinRegistrar => ({
      ...dte,
      razon: 'por_registrar',
      documentoId: null,
      periodoDelLibro: null,
      ...cambios,
    });

    it('un DTE de la bandeja dice si está pendiente o descartado y no lleva a ningún documento', () => {
      const pendiente = sinRegistrar({});
      const descartado = sinRegistrar({ estado: 'descartado' });

      expect(detallesDeDte(pendiente).at(-1)).toEqual({ etiqueta: 'Estado', valor: 'Pendiente' });
      expect(detallesDeDte(descartado).at(-1)).toEqual({ etiqueta: 'Estado', valor: 'Descartado' });
      expect(destinoDeSinRegistrar(pendiente)).toBeUndefined();
    });

    it('un registro anulado en el libro no se presenta como pendiente y lleva al documento', () => {
      const anulado = sinRegistrar({ razon: 'anulado_en_el_libro', estado: 'registrado', documentoId: 'doc1' });

      expect(detallesDeDte(anulado).at(-1)).toEqual({ etiqueta: 'Estado', valor: 'Registrado, anulado en el libro' });
      expect(ayudaDeSinRegistrar(anulado)).toContain('Revise si la SAT de verdad lo anuló');
      expect(destinoDeSinRegistrar(anulado)).toMatchObject({ params: { documentoId: 'doc1' } });
    });

    it('un registro en el libro de otro mes dice cuál es ese mes', () => {
      const otro = sinRegistrar({
        razon: 'en_otro_periodo',
        estado: 'registrado',
        documentoId: 'doc2',
        periodoDelLibro: '2026-11-01',
      });

      expect(detallesDeDte(otro).at(-1)).toEqual({ etiqueta: 'Período del libro', valor: 'noviembre de 2026' });
      expect(destinoDeSinRegistrar(otro)).toBeDefined();
    });
  });

  it('cuenta las diferencias de cada lista', () => {
    const cuadre = {
      sinRegistrar: seccion([dte]),
      sinDte: seccion(),
      anuladosEnLaSat: seccion([], 3),
      montosDistintos: seccion(),
    } as unknown as CuadreConLaSat;

    expect(conteosDelCuadre(cuadre).map((c) => [c.clave, c.total])).toEqual([
      ['sinRegistrar', 1],
      ['anuladosEnLaSat', 3],
      ['montosDistintos', 0],
      ['sinDte', 0],
    ]);
  });

  it('ofrece los últimos meses sin «todos los períodos»', () => {
    const opciones = opcionesDePeriodoDelCuadre(new Date(2026, 10, 23), '2026-11');

    expect(opciones[0]).toMatchObject({ valor: '2026-11' });
    expect(opciones.some((o) => o.valor === '')).toBe(false);
  });

  it('avisa cuántas filas no se muestran', () => {
    expect(filasOcultas(500, 1200)).toBe(700);
    expect(filasOcultas(3, 3)).toBe(0);
  });
});
