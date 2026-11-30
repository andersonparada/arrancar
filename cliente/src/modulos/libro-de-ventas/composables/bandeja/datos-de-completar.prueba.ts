import { describe, expect, it } from 'vitest';
import { filaDte } from './bandeja.soporte';
import {
  cambiosDeCompletar,
  edicionDeCompletarVacia,
  filaUnica,
  hayAlgoQueCompletar,
  notaPorCompletar,
  peticionDeCompletar,
  propuestasPorAplicar,
} from './datos-de-completar';

describe('completar filas de la bandeja', () => {
  it('sin escoger nada no hay qué guardar', () => {
    const vacia = edicionDeCompletarVacia();
    expect(hayAlgoQueCompletar(vacia)).toBe(false);
    expect(cambiosDeCompletar(vacia)).toEqual({});
  });

  it('manda solo lo escogido', () => {
    const edicion = { ...edicionDeCompletarVacia(), conceptoDeIngresoId: 'k1', tipoDeLinea: 'servicio' as const };
    expect(peticionDeCompletar(['a', 'b'], edicion)).toEqual({
      ids: ['a', 'b'],
      cambios: { conceptoDeIngresoId: 'k1', tipoDeLinea: 'servicio' },
      aplicarPropuestas: [],
    });
    expect(hayAlgoQueCompletar(edicion)).toBe(true);
  });

  it('usar la propuesta cuenta como algo por guardar y lo escrito a mano le gana', () => {
    const base = { ...edicionDeCompletarVacia(), usarElConceptoPropuesto: true, usarLaClasePropuesta: true };
    expect(propuestasPorAplicar(base)).toEqual(['conceptoDeIngresoId', 'claseFiscal']);
    expect(hayAlgoQueCompletar(base)).toBe(true);
    const escrito = { ...base, conceptoDeIngresoId: 'k2', claseFiscal: 'exenta' as const };
    expect(propuestasPorAplicar(escrito)).toEqual([]);
  });

  it('cliente y factura se piden solo con una fila marcada; la factura, con una nota', () => {
    const factura = filaDte();
    const nota = filaDte({ id: 'n', tipoDte: 'NCRE' });
    expect(filaUnica([factura])).toBe(factura);
    expect(filaUnica([factura, nota])).toBeNull();
    expect(notaPorCompletar([nota])).toBe(nota);
    expect(notaPorCompletar([factura])).toBeNull();
    expect(notaPorCompletar([nota, factura])).toBeNull();
  });
});
