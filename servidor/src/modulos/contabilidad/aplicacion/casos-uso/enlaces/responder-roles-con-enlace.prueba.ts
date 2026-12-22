import { describe, expect, it } from 'vitest';
import { UnidadDeTrabajoEnMemoria } from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import type { RolDeCuenta } from '../../../../core/contratos/contabilidad.contratos.js';
import { operador } from '../../../pruebas/escenario-de-partidas.soporte.js';
import { ResponderRolesConEnlace } from './responder-roles-con-enlace.js';

const responderCon = (enlazados: RolDeCuenta[]) =>
  new ResponderRolesConEnlace({
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    enlaces: { cuentaDe: async (rol) => (enlazados.includes(rol) ? 'cuenta-1' : null) },
  });
const roles: RolDeCuenta[] = ['otros_ingresos_de_subproductos', 'otros_ingresos'];

describe('contabilidad.roles_con_enlace', () => {
  it('dice cuáles de los roles pedidos tienen enlace general', async () => {
    const respuesta = await responderCon(['otros_ingresos']).ejecutar(operador, { roles });

    expect(respuesta).toEqual({ conEnlace: ['otros_ingresos'] });
  });

  it('sin ninguno responde vacío', async () => {
    expect(await responderCon([]).ejecutar(operador, { roles })).toEqual({ conEnlace: [] });
  });
});
