import { describe, expect, it } from 'vitest';
import type { PagosDeUnDocumento } from '../../servicios/pagos.api';
import { TEXTOS_DEL_PAGO } from '../../textos-de-compras-pagadas';
import { dejarAvisosDelRegistro, sinLoQueDiceElPago, tomarAvisosDelRegistro } from './avisos-del-registro';

describe('avisos del registro', () => {
  it('la ficha del documento recién creado recibe sus avisos una sola vez', () => {
    dejarAvisosDelRegistro('d-1', ['Ese período puede estar declarado.']);
    expect(tomarAvisosDelRegistro('d-1')).toEqual(['Ese período puede estar declarado.']);
    expect(tomarAvisosDelRegistro('d-1')).toEqual([]);
  });

  it('otro documento no recibe los avisos de éste', () => {
    dejarAvisosDelRegistro('d-1', ['Aviso']);
    expect(tomarAvisosDelRegistro('d-2')).toEqual([]);
  });

  it('sin avisos no queda nada pendiente', () => {
    dejarAvisosDelRegistro('d-1', []);
    expect(tomarAvisosDelRegistro('d-1')).toEqual([]);
  });
});

const antes = TEXTOS_DEL_PAGO.antesDelPrimerConteo;
const conPagos = (antesDelPrimerConteo: boolean) =>
  ({ pagos: [{ antesDelPrimerConteo }] }) as unknown as PagosDeUnDocumento;

describe('los avisos del registro junto al pago', () => {
  it('no repite el del conteo cuando el pago ya lo dice', () => {
    expect(sinLoQueDiceElPago([antes, 'Otro'], conPagos(true))).toEqual(['Otro']);
  });

  it('lo deja mientras el pago no lo diga', () => {
    expect(sinLoQueDiceElPago([antes], conPagos(false))).toEqual([antes]);
    expect(sinLoQueDiceElPago([antes], null)).toEqual([antes]);
  });
});
