import { describe, expect, it } from 'vitest';
import { InventarioInvalido } from './errores-de-inventario.js';
import { contarLinea, dejarComoNoEncontrada, lineaPendiente } from './linea-de-inventario.js';

const autor = { usuarioId: crypto.randomUUID(), ahora: new Date('2027-06-11T10:00:00Z') };
const ids = { inventarioId: crypto.randomUUID(), activoId: crypto.randomUUID() };
const unico = lineaPendiente({ ...ids, cantidad: 1 });
const grupo = lineaPendiente({ ...ids, cantidad: 50 });

describe('contarLinea', () => {
  it('anota lo hallado de un activo único, con quién y cuándo', () => {
    const contada = contarLinea(unico, { resultado: 'encontrado', estadoFisico: 'regular', leidoPorQr: true }, autor);

    expect(contada).toMatchObject({
      resultado: 'encontrado',
      estadoFisico: 'regular',
      leidoPorQr: true,
      contadoPor: autor.usuarioId,
      cantidadEncontrada: null,
    });
  });

  it('pide la cantidad encontrada en un grupo y no la acepta en un activo único', () => {
    expect(contarLinea(grupo, { resultado: 'encontrado', cantidadEncontrada: 48 }, autor).cantidadEncontrada).toBe(48);
    expect(() => contarLinea(grupo, { resultado: 'encontrado' }, autor)).toThrow(InventarioInvalido);
    expect(() => contarLinea(grupo, { resultado: 'encontrado', cantidadEncontrada: 0 }, autor)).toThrow(
      InventarioInvalido,
    );
    expect(() => contarLinea(unico, { resultado: 'encontrado', cantidadEncontrada: 1 }, autor)).toThrow(
      InventarioInvalido,
    );
    expect(() => contarLinea(grupo, { resultado: 'no_encontrado', cantidadEncontrada: 3 }, autor)).toThrow(
      InventarioInvalido,
    );
  });

  it('acepta más unidades de las esperadas (sobrarán al cerrar)', () => {
    expect(contarLinea(grupo, { resultado: 'encontrado', cantidadEncontrada: 52 }, autor).cantidadEncontrada).toBe(52);
  });

  it('pide la localidad solo cuando el activo está en otra ubicación', () => {
    const localidad = crypto.randomUUID();

    const movida = contarLinea(unico, { resultado: 'en_otra_ubicacion', localidadEncontradaId: localidad }, autor);

    expect(movida.localidadEncontradaId).toBe(localidad);
    expect(() => contarLinea(unico, { resultado: 'en_otra_ubicacion' }, autor)).toThrow(InventarioInvalido);
    expect(() => contarLinea(unico, { resultado: 'encontrado', localidadEncontradaId: localidad }, autor)).toThrow(
      InventarioInvalido,
    );
  });

  it('recontar deja lo último y limpia lo anterior', () => {
    const primera = contarLinea(
      grupo,
      { resultado: 'encontrado', cantidadEncontrada: 40, observacion: ' rayadas ' },
      autor,
    );
    expect(primera.observacion).toBe('rayadas');

    const segunda = contarLinea(primera, { resultado: 'no_encontrado' }, autor);

    expect(segunda).toMatchObject({ resultado: 'no_encontrado', cantidadEncontrada: null, observacion: null });
  });

  it('rechaza una observación de más de 300 caracteres', () => {
    expect(() => contarLinea(unico, { resultado: 'encontrado', observacion: 'x'.repeat(301) }, autor)).toThrow(
      InventarioInvalido,
    );
  });
});

describe('dejarComoNoEncontrada', () => {
  it('marca la línea sin contar como no encontrada con quien cierra', () => {
    expect(dejarComoNoEncontrada(unico, autor)).toMatchObject({
      resultado: 'no_encontrado',
      contadoPor: autor.usuarioId,
    });
  });
});
