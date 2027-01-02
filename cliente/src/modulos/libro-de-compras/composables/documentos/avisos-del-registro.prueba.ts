import { describe, expect, it } from 'vitest';
import type { PagosDeUnDocumento } from '../../servicios/pagos.api';
import { avisosQueFaltanPorDecir, dejarAvisosDelRegistro, tomarAvisosDelRegistro } from './avisos-del-registro';

const registro = (avisos: string[], avisosSinElDelConteo = avisos) => ({ avisos, avisosSinElDelConteo });
const vacio = registro([]);

describe('avisos del registro', () => {
  it('la ficha del documento recién creado recibe sus avisos una sola vez', () => {
    dejarAvisosDelRegistro('d-1', registro(['Ese período puede estar declarado.']));
    expect(tomarAvisosDelRegistro('d-1').avisos).toEqual(['Ese período puede estar declarado.']);
    expect(tomarAvisosDelRegistro('d-1')).toEqual(vacio);
  });

  it('otro documento no recibe los avisos de éste', () => {
    dejarAvisosDelRegistro('d-1', registro(['Aviso']));
    expect(tomarAvisosDelRegistro('d-2')).toEqual(vacio);
  });

  it('sin avisos no queda nada pendiente', () => {
    dejarAvisosDelRegistro('d-1', vacio);
    expect(tomarAvisosDelRegistro('d-1')).toEqual(vacio);
  });
});

const conPagos = (antesDelPrimerConteo: boolean) =>
  ({ pagos: [{ antesDelPrimerConteo }] }) as unknown as PagosDeUnDocumento;

describe('los avisos del registro junto al pago', () => {
  const conElDelConteo = registro(['El del conteo, con cualquier texto', 'Otro'], ['Otro']);

  it('no repite el del conteo cuando el pago ya lo dice', () => {
    expect(avisosQueFaltanPorDecir(conElDelConteo, conPagos(true))).toEqual(['Otro']);
  });

  it('lo deja mientras el pago no lo diga', () => {
    expect(avisosQueFaltanPorDecir(conElDelConteo, conPagos(false))).toEqual(conElDelConteo.avisos);
    expect(avisosQueFaltanPorDecir(conElDelConteo, null)).toEqual(conElDelConteo.avisos);
  });
});
