import { describe, expect, it } from 'vitest';
import type { Descuento } from '../../servicios/descuentos.tipos';
import { contarPorEstado, estadoParaElServidor, filtrarDescuentos, ordenarDescuentos } from './filtros-de-descuentos';

const descuento = (id: string, cambios: Partial<Descuento>): Descuento =>
  ({
    id,
    trabajadorId: 'a',
    clase: 'anticipo',
    estado: 'vigente',
    fechaDeInicio: '2026-01-01',
    juzgado: null,
    expediente: null,
    ...cambios,
  }) as Descuento;

const nombres: Record<string, string> = { a: 'Ana Pérez', b: 'Beto López' };
const nombreDe = (id: string) => nombres[id] ?? '';

describe('filtrarDescuentos', () => {
  const lista = [
    descuento('1', { estado: 'vigente' }),
    descuento('2', { estado: 'por_pagar', trabajadorId: 'b' }),
    descuento('3', { estado: 'terminado' }),
    descuento('4', { estado: 'anulado', clase: 'embargo_comun', juzgado: 'Juzgado Primero', expediente: 'E-9' }),
  ];

  it('«vigentes y por pagar» deja fuera lo terminado y lo anulado', () => {
    const filtros = { texto: '', clase: null, estado: 'activos' } as const;
    expect(filtrarDescuentos(lista, filtros, nombreDe).map((d) => d.id)).toEqual(['1', '2']);
  });

  it('«todos» los deja', () => {
    expect(filtrarDescuentos(lista, { texto: '', clase: null, estado: 'todos' }, nombreDe)).toHaveLength(4);
  });

  it('busca por persona, clase, juzgado o expediente sin tildes', () => {
    const todos = (texto: string) =>
      filtrarDescuentos(lista, { texto, clase: null, estado: 'todos' }, nombreDe).map((d) => d.id);
    expect(todos('perez')).toEqual(['1', '3', '4']);
    expect(todos('beto')).toEqual(['2']);
    expect(todos('primero')).toEqual(['4']);
    expect(todos('e-9')).toEqual(['4']);
    expect(todos('embargo')).toEqual(['4']);
  });

  it('cuenta por estado', () => {
    expect(contarPorEstado(lista)).toEqual({ vigente: 1, por_pagar: 1, terminado: 1, anulado: 1 });
  });
});

describe('estadoParaElServidor', () => {
  it('solo manda un estado exacto', () => {
    expect(estadoParaElServidor('activos')).toBeUndefined();
    expect(estadoParaElServidor('todos')).toBeUndefined();
    expect(estadoParaElServidor('terminado')).toBe('terminado');
  });
});

describe('ordenarDescuentos', () => {
  it('por nombre de la persona y, dentro, el más reciente primero', () => {
    const lista = [
      descuento('1', { trabajadorId: 'b', fechaDeInicio: '2026-02-01' }),
      descuento('2', { trabajadorId: 'a', fechaDeInicio: '2026-01-01' }),
      descuento('3', { trabajadorId: 'a', fechaDeInicio: '2026-03-01' }),
    ];
    expect(ordenarDescuentos(lista, nombreDe).map((d) => d.id)).toEqual(['3', '2', '1']);
  });
});
