import { describe, expect, it } from 'vitest';
import type { PropuestaDeLote } from '../../servicios/lotes.api';
import { conFilaCambiada, conProductos } from './cambios-de-varios';
import { conCantidad, loteNuevo, type EdicionDeLote } from './edicion-de-lote';
import { conMateria, conPropuestaDeVarios, productoExtra } from './lote-de-varios';
import { llaveDe, pedidoDe } from './pedido-de-propuesta';
import { preguntasVigentes } from './que-paso';

const litro = { unidadId: 'lt', unidadNombre: 'Litro' };
const ingrediente = (articuloId: string, cantidad: string, esBase = false) => ({
  ...{ renglonId: esBase ? 'base' : articuloId, nombre: articuloId, esBase },
  opciones: [{ articuloId, articuloNombre: articuloId, cantidad, principal: true, ...litro }],
});
const PROPUESTA: PropuestaDeLote = {
  ...{ recetaId: 'r', rinde: 'varios', fecha: '2026-12-31', preparada: '100', rendimiento: '100' },
  ...{ unidadNombre: 'Litro', preparacion: null, gastos: null, pideCodigoDeLote: false, llevaVencimiento: false },
  venceEl: null,
  ingredientes: [ingrediente('leche', '100', true), ingrediente('sal', '2')],
  productos: [],
};

function lote(usada: string): EdicionDeLote {
  const inicial = { ...loteNuevo('c', '2026-12-31'), recetaId: 'r' };
  return conMateria(conPropuestaDeVarios(inicial, PROPUESTA, null), 'base', usada);
}

const SUERO = { articuloId: 'suero', articuloNombre: 'Suero', ...litro, llevaVencimiento: false };
const derramar = (edicion: EdicionDeLote, perdida: string) =>
  conFilaCambiada(edicion, { ...edicion.filas[0]!, perdida }, 'base');

describe('lo contestado sobre lo aprovechado', () => {
  it('no vale si después se cambia lo derramado, salvo «se perdió»', () => {
    const contestada = { ...lote('100'), respuestaDelRendimiento: 'normal' as const };

    expect(derramar(contestada, '20').respuestaDelRendimiento).toBeNull();
    const perdida = { ...contestada, respuestaDelRendimiento: 'perdio' as const };
    expect(derramar(perdida, '20').respuestaDelRendimiento).toBe('perdio');
  });

  it('la pregunta se quita al anotar lo derramado: su porcentaje ya es viejo', () => {
    const por = { ingredientes: [], rendimiento: true };
    const antes = { ...lote('100'), productos: [productoExtra(SUERO)] };

    expect(preguntasVigentes(por, antes, derramar(antes, '20'))).toBeNull();
    expect(preguntasVigentes(por, antes, antes)).toEqual(por);
  });
});

describe('para cuánto se pide lo demás', () => {
  it('con 20 de 100 litros derramados se pide para 80 y lo cambiado a mano se conserva', () => {
    const derramado = derramar(lote('100'), '20');

    const pedido = pedidoDe(derramado, PROPUESTA)!;

    expect(pedido.preparada).toBe('80');
    expect(llaveDe(pedido)).not.toBe(llaveDe(pedidoDe(lote('100'), PROPUESTA)!));
    const para80 = {
      ...PROPUESTA,
      preparada: '80',
      ingredientes: [ingrediente('leche', '80', true), ingrediente('sal', '1.6')],
    };
    const nueva = conPropuestaDeVarios(derramado, para80, PROPUESTA);
    expect(nueva.filas.map((f) => [f.cantidad, f.perdida])).toEqual([
      ['100', '20'],
      ['1.6', ''],
    ]);
    const conSal = conFilaCambiada(derramado, conCantidad(derramado.filas[1]!, '3'), 'base');
    expect(conPropuestaDeVarios(conSal, para80, PROPUESTA).filas[1]!.cantidad).toBe('3');
  });

  it('con «Se perdió todo», corregir la materia prima en la lista manda y no regresa sola', () => {
    const perdido = { ...lote('480'), sePerdioTodo: true };

    const corregido = conFilaCambiada(perdido, conCantidad(perdido.filas[0]!, '200'), 'base');

    expect(corregido.preparada).toBe('200');
    expect(pedidoDe(corregido, PROPUESTA)!.preparada).toBe('200');
    expect(conPropuestaDeVarios(corregido, PROPUESTA, PROPUESTA).filas[0]!.cantidad).toBe('200');
  });
});

describe('lo que salió', () => {
  const conLomo = (): EdicionDeLote => ({
    ...lote('100'),
    productos: [productoExtra({ articuloId: 'queso', articuloNombre: 'Queso', ...litro, llevaVencimiento: false })],
  });
  const poner = (edicion: EdicionDeLote, datos: { buena?: string; danada?: string }) =>
    conProductos(
      edicion,
      edicion.productos.map((p) => ({ ...p, ...datos })),
    );

  it('otro peso anula la respuesta; agregar algo vacío, no', () => {
    const contestado = { ...poner(conLomo(), { buena: '28' }), respuestaDelRendimiento: 'normal' as const };
    const vacio = { ...contestado.productos[0]!, articuloId: 'suero', buena: '' };

    expect(conProductos(contestado, [...contestado.productos, vacio]).respuestaDelRendimiento).toBe('normal');
    expect(poner(contestado, { buena: '29' }).respuestaDelRendimiento).toBeNull();
    expect(poner(contestado, { danada: '1' }).respuestaDelRendimiento).toBeNull();
  });

  it('anotar lo dañado no borra «se perdió»', () => {
    const contestado = { ...poner(conLomo(), { buena: '28' }), respuestaDelRendimiento: 'perdio' as const };

    expect(poner(contestado, { danada: '2' }).respuestaDelRendimiento).toBe('perdio');
  });
});
