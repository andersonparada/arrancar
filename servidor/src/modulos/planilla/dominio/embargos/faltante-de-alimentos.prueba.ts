import { describe, expect, it } from 'vitest';
import type { DescuentoDeCalculo } from '../calculo/entrada.js';
import { descuento } from '../calculo/embargos.soporte.js';
import { faltanteComoAlimentos } from './faltante-de-alimentos.js';
import { lineaRetenida, ordenDeRetencion, paraMedir, recibo } from './retenciones.soporte.js';
import type { RetencionesDeUnaPersona } from './retencion.js';

/* Cada período deja a unos alimentos hasta Q5,000.00 y a un común Q3,500.00. */
const RETENIDO = 350_000;
const SUPUESTOS = { alimentosAtrasadosDesde: null, alcanzaIndemnizacion: false };
const QUINCENAS = [
  ['2026-10-01', '2026-10-15'],
  ['2026-10-16', '2026-10-31'],
] as const;

/** Las dos quincenas de octubre de una orden retenida como común. */
function persona(cambios: Partial<DescuentoDeCalculo>, sobreElTotal: number | null = null): RetencionesDeUnaPersona {
  const orden = paraMedir(descuento({ id: 'comun', cuota: 800_000, ...cambios }));
  const lineas = QUINCENAS.map(([periodoDesde, periodoHasta]) =>
    lineaRetenida('octubre', {
      lineaId: periodoHasta,
      reciboId: periodoHasta,
      periodoDesde,
      periodoHasta,
      monto: RETENIDO,
    }),
  );
  return {
    lineas,
    ordenes: new Map([['comun', ordenDeRetencion({ sobreElTotal })]]),
    recibos: new Map(
      lineas.map(({ reciboId, periodoDesde, periodoHasta }) => [
        reciboId,
        { ...recibo('octubre', { comun: RETENIDO }), periodo: { desde: periodoDesde, hasta: periodoHasta } },
      ]),
    ),
    paraMedir: new Map(lineas.map(({ reciboId }) => [reciboId, [orden]])),
    devuelto: new Map(),
  };
}

const faltante = (datos: RetencionesDeUnaPersona) => faltanteComoAlimentos(datos, 'comun', SUPUESTOS);

describe('lo que faltó retener como alimentos', () => {
  it('con cuota por período, la diferencia de cada uno', () => {
    const resultado = faltante(persona({ cuota: 500_000 }));

    expect(resultado.lineas.map(({ falto }) => falto)).toEqual(['1500.00', '1500.00']);
    expect(resultado.total).toBe('3000.00');
  });

  it('con tope por mes, no vuelve a contar en la segunda quincena lo que faltó en la primera', () => {
    const resultado = faltante(persona({ forma: 'monto_mensual', cuota: 800_000 }));

    expect(resultado.lineas).toMatchObject([{ retenido: '3500.00', leTocaba: '5000.00', falto: '1000.00' }]);
    expect(resultado.total).toBe('1000.00');
  });

  it('con el tope del mes ya retenido, no faltó nada', () => {
    expect(faltante(persona({ forma: 'monto_mensual', cuota: 700_000 })).total).toBe('0.00');
  });

  it('con monto total, retenido más faltante no pasan de él', () => {
    const resultado = faltante(persona({ cuota: 500_000 }, -200_000));

    expect(resultado.lineas.map(({ falto }) => falto)).toEqual(['1500.00', '500.00']);
    expect(resultado.total).toBe('2000.00');
  });

  it('en una orden cubierta no faltó nada', () => {
    expect(faltante(persona({ cuota: 500_000 }, 0))).toEqual({ lineas: [], total: '0.00' });
  });
});
