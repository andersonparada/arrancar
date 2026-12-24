import { describe, expect, it } from 'vitest';
import {
  TODO,
  armarCierres,
  conCosecha,
  operadorDeCierres as operador,
} from '../../../pruebas/armar-cierres.soporte.js';
import { ProponerCierre } from './proponer-cierre.js';

const labor = (laborDelDiaId: string, renglonesPendientes: number) => ({
  laborDelDiaId,
  salarialCentavos: 100,
  salarialConIgssCentavos: 0,
  bonificacionCentavos: 0,
  renglonesPendientes,
  renglonesIncompletos: 0,
});

async function avisosDe(labores: ReturnType<typeof labor>[] | null) {
  const a = armarCierres();
  conCosecha(a);
  a.dependencias.manoDeObra = { delCiclo: async () => labores };
  const entrada = { cicloId: a.ciclo.id.valor, solicitud: {}, vista: TODO };
  const propuesta = await new ProponerCierre(a.dependencias).ejecutar(operador, entrada);
  return propuesta.avisos.filter((aviso) => aviso.codigo === 'falta_la_mano_de_obra');
}

describe('proponer el cierre con labores del día sin pagar', () => {
  it('avisa cuántas faltan antes de que el cierre las rechace', async () => {
    const [aviso] = await avisosDe([labor('a', 2), labor('b', 1), labor('c', 0)]);

    expect(aviso?.mensaje).toContain('A esta siembra le falta la mano de obra de 2 labores.');
  });

  it('sin Planilla o con todo pagado no dice nada', async () => {
    expect(await avisosDe(null)).toEqual([]);
    expect(await avisosDe([labor('a', 0)])).toEqual([]);
  });
});
