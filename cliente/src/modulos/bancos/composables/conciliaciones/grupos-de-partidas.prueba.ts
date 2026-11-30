import { describe, expect, it } from 'vitest';
import type { PartidasDeConciliacion } from '../../servicios/conciliaciones.api';
import { gruposDePartidas } from './grupos-de-partidas';

const vacias: PartidasDeConciliacion = { chequesEnCirculacion: [], otrosDebitosEnTransito: [], creditosEnTransito: [] };
const cuota = { movimientoId: 'm' } as never;

describe('gruposDePartidas', () => {
  it('en una tarjeta invierte los signos, usa los rótulos del diseño y no muestra cheques', () => {
    const grupos = gruposDePartidas({ ...vacias, cuotasPorFacturar: [cuota] }, true);
    expect(grupos.map((g) => [g.titulo, g.signo])).toEqual([
      ['Consumos que el emisor aún no cobró', '−'],
      ['Pagos en tránsito', '+'],
      ['Cuotas por facturar del emisor', '−'],
    ]);
  });

  it('en una tarjeta sin cuotas oculta el grupo de cuotas', () => {
    expect(gruposDePartidas(vacias, true).map((g) => g.clave)).toEqual([
      'otrosDebitosEnTransito',
      'creditosEnTransito',
    ]);
  });

  it('en una cuenta conserva cheques y los signos de siempre', () => {
    const grupos = gruposDePartidas(vacias, false);
    expect(grupos.map((g) => g.clave)).toEqual([
      'chequesEnCirculacion',
      'otrosDebitosEnTransito',
      'creditosEnTransito',
    ]);
    expect(grupos[2]?.signo).toBe('−');
  });
});
