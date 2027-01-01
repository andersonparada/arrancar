import { describe, expect, it } from 'vitest';
import { calendarioDeLaDemo } from '../calendario.js';
import { EMPRESA_A } from './datos.js';
import { declararMesesPresentados } from './declaraciones.js';
import type { Libros } from './empresa.js';
import { planDeLaOficina } from './plan.js';

describe('las declaraciones de la demo de la oficina', () => {
  it('declara en orden los meses presentados, el primero sin saldo a favor, y deja el último', async () => {
    const enviado: [string, unknown][] = [];
    const contadora = { post: async (ruta: string, cuerpo: unknown) => void enviado.push([ruta, cuerpo]) };
    const plan = planDeLaOficina(calendarioDeLaDemo('2027-01-04', '2027-01-04'), EMPRESA_A);

    await declararMesesPresentados({ contadora, plan } as unknown as Libros);

    const ruta = (mes: string) => `/api/libro-de-compras/periodos/${mes}/declarar`;
    expect(enviado.map(([donde]) => donde)).toEqual(['2026-09', '2026-10', '2026-11'].map(ruta));
    expect(enviado[0]![1]).toEqual({
      ...{ fechaDePresentacion: '2026-10-24', remanenteDeRetencionesAnterior: '0.00' },
      remanenteDeCreditoAnterior: '0.00',
    });
    expect(enviado[1]![1]).toEqual({ fechaDePresentacion: '2026-11-24' });
  });
});
