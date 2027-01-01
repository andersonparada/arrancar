import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import { loteNuevo, type FilaDeLote } from './edicion-de-lote';
import {
  conDanado,
  contestarIngrediente,
  contestarRendimiento,
  diferenciasDe,
  hayPreguntaNueva,
  preguntasPendientes,
  preguntasVigentes,
  sacoMas,
  sinPregunta,
  tituloDeIngrediente,
} from './que-paso';
import { diferenciaDe, usosDe } from './textos-de-lote';

const FILA: FilaDeLote = {
  ...{ renglonId: 'f', nombre: 'Fresa', articuloId: 'fresa', cantidad: '90', perdida: '' },
  ...{ causa: null, respuesta: null },
  opciones: [
    {
      articuloId: 'fresa',
      articuloNombre: 'Fresa',
      cantidad: '75',
      principal: true,
      unidadId: 'l',
      unidadNombre: 'lb',
    },
  ],
};
const POR = { ingredientes: [{ renglonId: 'f', nombre: 'Fresa' }], rendimiento: true };

describe('«¿Qué pasó?»', () => {
  it('lee lo que el servidor pide explicar', () => {
    expect(diferenciasDe(POR)).toEqual(POR);
    expect(diferenciasDe(undefined)).toBeNull();
  });

  it('solo ofrece «se echó a perder» si se sacó más de lo normal', () => {
    expect(sacoMas(FILA)).toBe(true);
    expect(sacoMas({ ...FILA, cantidad: '60' })).toBe(false);
  });

  it('«Anoté mal» vuelve a la cantidad normal', () => {
    expect(contestarIngrediente(FILA, 'anote_mal')).toMatchObject({ cantidad: '75', respuesta: null });
  });

  it('queda pendiente hasta contestar, y «se perdió» pide cuánto', () => {
    const edicion = { ...loteNuevo('c', '2026-01-01'), producida: '80', preparada: '100', filas: [FILA] };
    const contestada = contestarRendimiento({ ...edicion, filas: [contestarIngrediente(FILA, 'normal')] }, 'normal');
    const sinCuanto = { ...contestada, filas: [contestarIngrediente(FILA, 'perdio')] };

    expect(preguntasPendientes(edicion, POR)).toBe(true);
    expect(preguntasPendientes(contestada, POR)).toBe(false);
    expect(preguntasPendientes(sinCuanto, POR)).toBe(true);
    expect(preguntasPendientes({ ...sinCuanto, filas: [{ ...sinCuanto.filas[0]!, perdida: '5' }] }, POR)).toBe(false);
  });
});

describe('las preguntas al corregir', () => {
  const edicion = { ...loteNuevo('c', '2026-01-01'), producida: '80', preparada: '100', filas: [FILA] };

  it('quita la del ingrediente o la del rendimiento que se corrigió', () => {
    const conOtraCantidad = { ...edicion, filas: [{ ...FILA, cantidad: '75' }] };

    expect(preguntasVigentes(POR, edicion, conOtraCantidad)).toEqual({ ingredientes: [], rendimiento: true });
    expect(preguntasVigentes(POR, edicion, { ...edicion, producida: '' })).toEqual({ ...POR, rendimiento: false });
    expect(preguntasVigentes(POR, edicion, { ...conOtraCantidad, producida: '98' })).toBeNull();
  });

  it('escribir lo perdido o lo dañado no la quita', () => {
    const conPerdida = { ...edicion, danada: '2', filas: [{ ...FILA, perdida: '5' }] };

    expect(preguntasVigentes(POR, edicion, conPerdida)).toEqual(POR);
  });

  it('solo una pregunta que no estaba a la vista vuelve a llamar la atención', () => {
    const quedan = sinPregunta(POR, 'f')!;

    expect(hayPreguntaNueva(quedan, POR)).toBe(false);
    expect(hayPreguntaNueva(POR, quedan)).toBe(true);
  });

  it('con «Se perdió todo» no queda nada por contestar', () => {
    expect(preguntasPendientes({ ...edicion, sePerdioTodo: true }, POR)).toBe(false);
  });

  it('con algo ya perdido habla de lo que fue al producto', () => {
    expect(tituloDeIngrediente(FILA)).toBe('Fresa: sacó 90 y lo normal son 75');
    expect(tituloDeIngrediente({ ...FILA, cantidad: '75', perdida: '10' })).toBe(
      'Fresa: al producto fueron 65 y lo normal son 75; se echaron a perder 10',
    );
  });
});

describe('lo que la ficha dice del uso', () => {
  beforeEach(() => setActivePinia(createPinia()));

  const consumo = {
    ...{ renglonId: 'f', articuloId: 'fresa', articuloNombre: 'Fresa', loteCodigo: null, unidadNombre: 'Libra' },
    ...{ cantidadEsperada: '75.0000', cantidadUsada: '75.0000', cantidadPerdida: '5.0000', nota: null },
  };

  it('suma los lotes del artículo y dice cuánto se apartó de lo normal', () => {
    const [uso] = usosDe([consumo]);
    expect(diferenciaDe(uso!)).toBe('Usó 5.00 libras más de lo normal, contando lo perdido');
    expect(diferenciaDe(usosDe([{ ...consumo, cantidadPerdida: '0' }])[0]!)).toBeNull();
    expect(diferenciaDe(usosDe([{ ...consumo, renglonId: null }])[0]!)).toBe('No está en la receta');
  });
});

describe('cuando lo anotado ya cuadra', () => {
  const POR_RENDIMIENTO = { ingredientes: [], rendimiento: true };
  const lote = (producida: string, danada: string) => ({
    ...loteNuevo('c', '2026-01-01'),
    ...{ preparada: '100.0000', producida, danada },
  });

  it('no queda nada que contestar', () => {
    expect(preguntasPendientes(lote('100', ''), POR_RENDIMIENTO)).toBe(false);
    expect(preguntasPendientes(lote('70', '30'), POR_RENDIMIENTO)).toBe(false);
    expect(preguntasPendientes(lote('70', '10'), POR_RENDIMIENTO)).toBe(true);
    expect(preguntasPendientes(lote('100', '20'), POR_RENDIMIENTO)).toBe(true);
  });

  it('cambiar lo dañado anula «Así sale normalmente»', () => {
    const contestada = contestarRendimiento(lote('70', '10'), 'normal');

    expect(conDanado(contestada, '5').respuestaDelRendimiento).toBeNull();
  });

  it('«Anoté mal» con dañados borra los buenos y conserva lo dañado y su causa', () => {
    const antes = { ...lote('100', '20'), causaDelDanado: 'caso_fortuito' as const };

    expect(contestarRendimiento(antes, 'anote_mal')).toMatchObject({
      ...{ producida: '', danada: '20', causaDelDanado: 'caso_fortuito' },
    });
  });
});
