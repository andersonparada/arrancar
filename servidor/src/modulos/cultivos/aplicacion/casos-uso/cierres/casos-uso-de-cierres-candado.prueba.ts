import { beforeEach, describe, expect, it } from 'vitest';
import { MAIZ, TODO, armarCierres, conCosecha, contratoEnPorcentaje } from '../../../pruebas/armar-cierres.soporte.js';
import { operadorDeCierres as operador } from '../../../pruebas/armar-cierres.soporte.js';
import { CerrarCiclo } from './cerrar-ciclo.js';
import { ProponerCierre } from './proponer-cierre.js';

let a: ReturnType<typeof armarCierres>;

const entrada = () => ({ cicloId: a.ciclo.id.valor, solicitud: {}, vista: TODO });
const contrato = (contratoId: string, numero: number) => ({ ...contratoEnPorcentaje(), contratoId, numero });

beforeEach(() => {
  a = armarCierres();
  conCosecha(a);
  a.cosechado.cosechado = '50.0000';
  a.rentas.arrendamiento = 'rubro-arrendamiento';
  a.rentas.principal(MAIZ, '2.000000');
  a.politica.politicaActual = { ...a.politica.politicaActual, porcentaje: 'estimado_mensual_con_ajuste' };
});

describe('el candado de las rentas al cerrar', () => {
  it('se toma por contrato en orden de identificador; la propuesta no lo toma', async () => {
    a.contratos.contratos = [contrato('c2', 2), contrato('c1', 1)];
    const bloqueados: string[] = [];
    a.rentas.bloquearRentasDelContrato = async (id) => void bloqueados.push(id);

    await new ProponerCierre(a.dependencias).ejecutar(operador, entrada());
    expect(bloqueados).toEqual([]);

    await new CerrarCiclo(a.dependencias).ejecutar(operador, entrada());
    expect(bloqueados).toEqual(['c1', 'c2']);
  });

  it('calcula con el contrato leído después del candado', async () => {
    a.contratos.contratos = [contrato('c1', 1)];
    a.rentas.bloquearRentasDelContrato = async () => {
      a.contratos.contratos = [{ ...contrato('c1', 1), porcentajeDeCosecha: '30' }];
    };

    const { cierre } = await new CerrarCiclo(a.dependencias).ejecutar(operador, entrada());

    expect(cierre.ajustesDeRenta).toEqual([expect.objectContaining({ cantidad: '15.0000' })]);
  });
});
