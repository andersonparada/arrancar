import { describe, expect, it } from 'vitest';
import { SEMANA, diasDeJornal, entradaDeJornalero, reciboDe } from './entrada-de-ejemplo.soporte.js';
import { fraccion } from './fraccion.js';
import { septimosPorCompletar } from './septimo-por-completar.js';
import { NADA_PAGADO } from './ya-pagado.js';

/** Lo que la ordinaria pagó de séptimo de la semana del 2 de marzo, con los días laborados de sus líneas. */
function pagadoPorLaOrdinaria(dias: number) {
  const recibo = reciboDe(entradaDeJornalero({ novedades: diasDeJornal(dias) }));
  const linea = recibo.lineas.find(({ claveDeSistema }) => claveDeSistema === 'septimo_dia')!;
  return { monto: linea.monto, laborados: linea.cantidad! };
}

const entradaConGoce = (pagado: ReturnType<typeof pagadoPorLaOrdinaria> | null) =>
  entradaDeJornalero({
    complementaria: true,
    goces: new Map(['2026-03-05', '2026-03-06', '2026-03-07'].map((fecha) => [fecha, fraccion(11_000)])),
    yaPagado: {
      ...NADA_PAGADO,
      novedades: diasDeJornal(3),
      septimo: new Map(pagado ? [['2026-03-02', pagado]] : []),
    },
  });

describe('el séptimo que falta de una semana aprobada antes del goce', () => {
  it('es el de la semana completa menos lo que ya se pagó', () => {
    const pagado = pagadoPorLaOrdinaria(3);

    const [falta] = septimosPorCompletar(entradaConGoce(pagado), ['2026-03-05']);

    expect(falta!.semanaDesde).toBe(SEMANA.desde);
    expect(falta!.linea.monto + pagado.monto).toBe(pagadoPorLaOrdinaria(6).monto);
    expect(falta!.linea.cantidad).toBe('3.00');
    expect(falta!.dias).toEqual({ num: 1n, den: 2n });
  });

  it('no queda nada si ya se pagó completo', () => {
    expect(septimosPorCompletar(entradaConGoce(pagadoPorLaOrdinaria(6)), ['2026-03-05'])).toEqual([]);
  });
});
