import { describe, expect, it } from 'vitest';
import { directosQueJuntosPasan } from './directos-juntos.js';
import { fila } from './reporte-de-directos.soporte.js';

const cobro = (montoCentavos: number, fecha = '2026-02-10') =>
  fila({ fecha, medio: 'efectivo', montoCentavos }, { contabaAlHasta: true, anulacion: null });

describe('cobros directos que juntos pasan del tope', () => {
  const mismoCliente = (filas: ReturnType<typeof cobro>[]) =>
    filas.map((una) => ({ ...una, cobro: { ...una.cobro, clienteId: 'cliente' } }));

  it('marca dos del mismo cliente y día que entraron solos y juntos pasan', () => {
    const grupos = directosQueJuntosPasan(mismoCliente([cobro(30000), cobro(30000)]), 50000);
    expect(grupos).toEqual([expect.objectContaining({ cantidad: 2, total: '600.00', fecha: '2026-02-10' })]);
  });

  it('no marca si no pasan, si son de otro día, si cada uno ya pedía otra persona o si ya no cuentan', () => {
    expect(directosQueJuntosPasan(mismoCliente([cobro(20000), cobro(30000)]), 50000)).toEqual([]);
    expect(directosQueJuntosPasan(mismoCliente([cobro(30000), cobro(30000, '2026-02-11')]), 50000)).toEqual([]);
    expect(directosQueJuntosPasan(mismoCliente([cobro(60000), cobro(70000)]), 50000)).toEqual([]);
    expect(directosQueJuntosPasan(mismoCliente([cobro(30000), cobro(30000)]), 0)).toEqual([]);
    const anulado = { ...cobro(30000), contabaAlHasta: false };
    expect(directosQueJuntosPasan(mismoCliente([cobro(30000), anulado]), 50000)).toEqual([]);
  });
});
