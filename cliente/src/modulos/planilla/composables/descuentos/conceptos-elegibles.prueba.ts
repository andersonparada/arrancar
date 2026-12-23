import { describe, expect, it } from 'vitest';
import type { ConceptoElegible } from '../../servicios/descuentos.tipos';
import { opcionesDeConcepto } from './conceptos-elegibles';

const conceptos: ConceptoElegible[] = [
  { id: 'a', nombre: 'Anticipo', clase: 'anticipo' },
  { id: 'b', nombre: 'Cooperativa', clase: 'cuota_sindical' },
];

describe('opcionesDeConcepto', () => {
  it('ofrece solo los de la clase', () => {
    expect(opcionesDeConcepto(conceptos, 'cuota_sindical')).toEqual([{ valor: 'b', texto: 'Cooperativa' }]);
    expect(opcionesDeConcepto(conceptos, null)).toEqual([]);
  });
});
