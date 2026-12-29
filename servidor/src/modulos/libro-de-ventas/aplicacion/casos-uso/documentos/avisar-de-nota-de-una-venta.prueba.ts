import { describe, expect, it } from 'vitest';
import type { NotaPorAvisar } from './avisar-de-nota-de-una-venta.js';
import { AvisarDeNotaDeUnaVenta } from './avisar-de-nota-de-una-venta.js';

const OPERADOR = { usuarioId: 'u1', cuentaId: 'c1', empresaId: 'e1' };

const avisar = (nota: Partial<NotaPorAvisar>, regimenIva = 'general') =>
  new AvisarDeNotaDeUnaVenta({
    unidadDeTrabajo: { ejecutar: (_operador, trabajo) => trabajo() },
    repositorio: { buscar: async () => ({ ficha: { fechaEmision: '2026-01-15' } }) as never },
    historial: { regimenEn: async () => ({ regimenIva }) as never },
    configuracion: { paraEmpresa: async () => ({ mesesDeAvisoDeLaNota: 2 }) as never },
  }).ejecutar(OPERADOR as never, { documentoId: 'd1', tipoDte: 'NCRE', fechaEmision: '2026-02-01', ...nota });

describe('avisos de la nota de una devolución, antes de pedirla', () => {
  it('el último día del plazo no avisa; el siguiente, sí', async () => {
    expect((await avisar({ fechaEmision: '2026-03-14' })).avisos).toEqual([]);
    expect((await avisar({ fechaEmision: '2026-03-15' })).avisos).toEqual([
      expect.stringContaining('la SAT podría no aceptar la rebaja del IVA'),
    ]);
  });

  it('la nota de abono avisa que no rebaja los ingresos del mes', async () => {
    const { avisos } = await avisar({ tipoDte: 'NABN' }, 'pequeno_contribuyente');

    expect(avisos).toHaveLength(1);
  });
});
