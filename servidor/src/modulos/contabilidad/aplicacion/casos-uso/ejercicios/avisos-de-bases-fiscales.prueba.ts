import { describe, expect, it } from 'vitest';
import { operadorDePrueba } from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { avisosDeBasesFiscales } from './avisos-de-bases-fiscales.js';

const BIEN = { activoId: 'a', nombre: 'Tractor', baseContableCentavos: 100, baseFiscalCentavos: 80 };

function dependencias(marco: 'niif_pymes' | 'base_fiscal', preguntas: string[]) {
  return {
    marcos: { listar: async () => [] },
    configuracionDeMarco: { marcoPorOmision: async () => marco },
    bases: {
      aLaFecha: async (_: unknown, fecha: string) => {
        preguntas.push(fecha);
        return [BIEN];
      },
    },
  } as unknown as Parameters<typeof avisosDeBasesFiscales>[0];
}

const avisar = (marco: 'niif_pymes' | 'base_fiscal', huboUtilidades: boolean, preguntas: string[] = []) =>
  avisosDeBasesFiscales(dependencias(marco, preguntas), operadorDePrueba(), {
    ejercicio: 2027,
    foto: { huboUtilidades },
  });

describe('el aviso de bases distintas al cerrar el año', () => {
  it('pregunta al 31 de diciembre con NIIF y el régimen sobre utilidades', async () => {
    const preguntas: string[] = [];

    const avisos = await avisar('niif_pymes', true, preguntas);

    expect(avisos.map(({ codigo }) => codigo)).toEqual(['bases_fiscales_y_contables_distintas']);
    expect(preguntas).toEqual(['2027-12-31']);
  });

  it('con base fiscal o sin el régimen sobre utilidades no pregunta ni avisa', async () => {
    const preguntas: string[] = [];

    expect(await avisar('base_fiscal', true, preguntas)).toEqual([]);
    expect(await avisar('niif_pymes', false, preguntas)).toEqual([]);
    expect(preguntas).toEqual([]);
  });
});
