import { describe, expect, it } from 'vitest';
import type { ParcelaDeContrato } from '../../servicios/contratos.api';
import type { Parcela } from '../../servicios/parcelas.api';
import { consultaDeLaLista, hayFiltrosPuestos } from './filtros-de-contratos';
import { ordenarContratosDeLaParcela } from './orden-de-contratos';
import {
  alternarParcela,
  contrapartesParaElegir,
  filtrarParcelas,
  hayDivisiones,
  parcelasDeLaLocalidad,
  parcelasParaElegir,
} from './parcelas-del-contrato';

const parcela = (id: string, codigo: string, nombre = `Parcela ${codigo}`) => ({ id, codigo, nombre }) as Parcela;

describe('parcelas para elegir en un contrato', () => {
  it('del catálogo toma solo las de la localidad elegida, sin pedir ver parcelas; sin localidad, ninguna', () => {
    const catalogo = [
      { ...parcela('a', 'P-1'), localidadId: 'l1' },
      { ...parcela('b', 'P-2'), localidadId: 'l2' },
    ];

    expect(parcelasDeLaLocalidad(catalogo, 'l1').map(({ id }) => id)).toEqual(['a']);
    expect(parcelasDeLaLocalidad(catalogo, null)).toEqual([]);
  });

  it('solo hay divisiones si alguna parcela es parte de otra', () => {
    const terreno = { ...parcela('a', 'P-1'), localidadId: 'l1', parcelaMadreId: null };

    expect(hayDivisiones([terreno])).toBe(false);
    expect(hayDivisiones([terreno, { ...terreno, id: 'b', parcelaMadreId: 'a' }])).toBe(true);
  });

  it('al editar, las parcelas que el contrato cubre y siguen activas no salen marcadas como inactivas', () => {
    const cubiertas: ParcelaDeContrato[] = [
      { parcelaId: 'a', codigo: 'P-1', nombre: 'Parcela P-1', superficieM2: null },
    ];
    const lista = parcelasParaElegir(
      parcelasDeLaLocalidad([{ ...parcela('a', 'P-1'), localidadId: 'l1' }], 'l1'),
      cubiertas,
    );

    expect(lista.map(({ inactiva }) => inactiva)).toEqual([false]);
  });

  it('ordena por código como número: P-2 va antes que P-10', () => {
    const lista = parcelasParaElegir([parcela('a', 'P-10'), parcela('b', 'P-2')], []);

    expect(lista.map(({ codigo }) => codigo)).toEqual(['P-2', 'P-10']);
  });

  it('conserva la parcela inactiva que el contrato ya cubre, marcada, sin repetir las activas', () => {
    const cubiertas: ParcelaDeContrato[] = [
      { parcelaId: 'a', codigo: 'P-1', nombre: 'Parcela P-1', superficieM2: null },
      { parcelaId: 'z', codigo: 'P-9', nombre: 'Vieja', superficieM2: null },
    ];
    const lista = parcelasParaElegir([parcela('a', 'P-1')], cubiertas);

    expect(lista).toHaveLength(2);
    expect(lista.find(({ id }) => id === 'z')?.inactiva).toBe(true);
    expect(lista.find(({ id }) => id === 'a')?.inactiva).toBe(false);
  });

  it('busca por código o por nombre sin importar mayúsculas', () => {
    const lista = parcelasParaElegir([parcela('a', 'P-1', 'Potrero Norte'), parcela('b', 'P-2', 'Lote Sur')], []);

    expect(filtrarParcelas(lista, 'norte').map(({ id }) => id)).toEqual(['a']);
    expect(filtrarParcelas(lista, 'p-2').map(({ id }) => id)).toEqual(['b']);
    expect(filtrarParcelas(lista, '  ')).toHaveLength(2);
  });

  it('marca y desmarca una parcela sin perder los m² de las demás', () => {
    const marcadas = [{ parcelaId: 'a', superficieM2: '100' }];
    const con = alternarParcela(marcadas, 'b');

    expect(con).toEqual([
      { parcelaId: 'a', superficieM2: '100' },
      { parcelaId: 'b', superficieM2: '' },
    ]);
    expect(alternarParcela(con, 'b')).toEqual(marcadas);
  });
});

describe('contrapartes para elegir', () => {
  it('suma la contraparte actual si ya no está activa y deja todo por nombre', () => {
    const lista = contrapartesParaElegir(
      [
        { id: '2', nombre: 'Zeta' },
        { id: '1', nombre: 'Álvarez' },
      ],
      { id: '3', nombre: 'Beta (inactiva)' },
    );

    expect(lista.map(({ nombre }) => nombre)).toEqual(['Álvarez', 'Beta (inactiva)', 'Zeta']);
  });

  it('no la repite si ya está entre las activas', () => {
    const activas = [{ id: '1', nombre: 'Alfa' }];

    expect(contrapartesParaElegir(activas, { id: '1', nombre: 'Alfa' })).toEqual(activas);
  });
});

describe('contratos de una parcela', () => {
  it('muestra primero los vigentes, luego los terminados y al final los anulados, el más reciente primero', () => {
    const c = (id: string, estado: 'vigente' | 'terminado' | 'anulado', inicio: string) =>
      ({ id, estado, fechaDeInicio: inicio }) as never;
    const orden = ordenarContratosDeLaParcela([
      c('anulado', 'anulado', '2026-05-01'),
      c('viejo', 'terminado', '2020-01-01'),
      c('vigente-1', 'vigente', '2024-01-01'),
      c('vigente-2', 'vigente', '2026-01-01'),
    ]);

    expect(orden.map(({ id }) => id)).toEqual(['vigente-2', 'vigente-1', 'viejo', 'anulado']);
  });
});

describe('filtros de la lista de contratos', () => {
  const base = { localidadId: null, lado: null, clase: null, estado: 'vigente', texto: '', porVencer: false } as const;

  it('al abrir se ven los vigentes y no cuenta como filtro puesto', () => {
    expect(hayFiltrosPuestos({ ...base })).toBe(false);
  });

  it('cambiar el estado, escribir texto o pedir los que vencen cuentan como filtro', () => {
    expect(hayFiltrosPuestos({ ...base, estado: null })).toBe(true);
    expect(hayFiltrosPuestos({ ...base, texto: 'alfa' })).toBe(true);
    expect(hayFiltrosPuestos({ ...base, porVencer: true })).toBe(true);
    expect(hayFiltrosPuestos({ ...base, lado: 'otorgado' })).toBe(true);
  });

  it('«por vencer» se manda como fecha tope; sin él, sin fecha', () => {
    expect(consultaDeLaLista({ ...base, porVencer: true }, '2026-11-24').venceAntesDe).toBe('2027-01-23');
    expect(consultaDeLaLista({ ...base }, '2026-11-24').venceAntesDe).toBeNull();
  });
});
