import { describe, expect, it } from 'vitest';
import { diferenciasDelDocumento } from './diferencias-del-documento.js';

const venta = { clienteId: null, cliente: 'Juan Morales', totalCentavos: 600000, moneda: 'GTQ' };

describe('las diferencias entre la venta de ganado y su documento', () => {
  it('avisa de otro comprador y de otro monto', () => {
    const documento = { ...venta, cliente: 'Pedro Ruiz', totalCentavos: 150000 };

    expect(diferenciasDelDocumento(venta, documento)).toEqual({ otroComprador: true, otroMonto: true });
  });

  it('el mismo nombre escrito distinto y el mismo monto coinciden', () => {
    const documento = { ...venta, cliente: ' juan  MORALES ' };

    expect(diferenciasDelDocumento(venta, documento)).toEqual({ otroComprador: false, otroMonto: false });
  });

  it('con las dos fichas de cliente manda el registro, no el nombre', () => {
    const conFicha = { ...venta, clienteId: 'a' };

    expect(diferenciasDelDocumento(conFicha, { ...conFicha, cliente: 'J. Morales' }).otroComprador).toBe(false);
    expect(diferenciasDelDocumento(conFicha, { ...conFicha, clienteId: 'b' }).otroComprador).toBe(true);
  });

  it('sin precio anotado o sin ver los montos no se compara el monto', () => {
    expect(diferenciasDelDocumento({ ...venta, totalCentavos: null }, venta).otroMonto).toBe(false);
  });
});
