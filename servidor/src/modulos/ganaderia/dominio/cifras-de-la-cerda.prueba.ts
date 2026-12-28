import { describe, expect, it } from 'vitest';
import { cifrasDeLaCerda, gananciaDiariaKg, type CamadaParaCifras } from './cifras-de-la-cerda.js';
import { estadoReproductivo, type EventosParaElEstado } from './estado-reproductivo.js';

const destete = { fecha: '2026-06-15', cabezas: 10, pesoTotalKg: '62', sinDestetados: null };
const camada: CamadaParaCifras = {
  partoId: 'p1',
  fecha: '2026-05-25',
  nacidosVivos: 12,
  pesoAlNacerKg: '17.40',
  destete,
};

describe('las cifras de la cerda', () => {
  it('ganan 0.226 kg por día: de 1.45 a 6.20 kg en 21 días', () => {
    expect(gananciaDiariaKg(camada)).toBe(0.226);
  });

  it('cuentan nacidos vivos, destetados y los días del destete al servicio', () => {
    expect(cifrasDeLaCerda([camada], ['2026-02-01', '2026-06-20'])).toMatchObject({
      nacidosVivos: 12,
      destetados: 10,
      diasDeDesteteAServicio: 5,
    });
  });

  it('sin dato si la sirvieron lactando', () => {
    expect(cifrasDeLaCerda([camada], ['2026-06-10', '2026-06-20']).diasDeDesteteAServicio).toBeNull();
  });

  it('cero por muerte son 0 destetados; cero por venta es «sin dato»', () => {
    const vacio = { ...destete, cabezas: 0, pesoTotalKg: null };
    const con = (sinDestetados: 'murieron' | 'vendidos_o_pasados') =>
      cifrasDeLaCerda([{ ...camada, destete: { ...vacio, sinDestetados } }], []).destetados;

    expect([con('murieron'), con('vendidos_o_pasados')]).toEqual([0, null]);
  });
});

describe('el estado de la cerda tras destetar', () => {
  const eventos = (cambios: Partial<EventosParaElEstado>): EventosParaElEstado => ({
    ultimoServicio: '2026-02-01',
    ultimoDiagnostico: null,
    ultimoParto: { fecha: '2026-05-25', tipo: 'normal' },
    ultimoSecado: null,
    ...cambios,
  });

  it('queda vacía al destetar', () => {
    expect(estadoReproductivo(eventos({}))).toBe('parida');
    expect(estadoReproductivo(eventos({ ultimoDestete: '2026-06-15' }))).toBe('vacia');
  });

  it('servida lactando (día 30) y destetada el 45 sigue servida o preñada', () => {
    const servida = { ultimoServicio: '2026-06-24', ultimoDestete: '2026-07-09' };
    const prenada = { ...servida, ultimoDiagnostico: { fecha: '2026-07-01', resultado: 'prenada' as const } };

    expect(estadoReproductivo(eventos(servida))).toBe('servida');
    expect(estadoReproductivo(eventos(prenada))).toBe('prenada');
  });

  it('un parto de cerda sin nacidos vivos la deja vacía', () => {
    expect(estadoReproductivo(eventos({ ultimoParto: { fecha: '2026-05-25', tipo: 'normal', sinCrias: true } }))).toBe(
      'vacia',
    );
  });
});
