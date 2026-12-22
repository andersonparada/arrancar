import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { RolDeCuenta } from '../../../../core/contratos/contabilidad.contratos.js';
import type { ResolutorDeEnlaces } from '../../puertos/puertos-de-hechos.js';

interface Dependencias {
  unidadDeTrabajo: UnidadDeTrabajo;
  enlaces: ResolutorDeEnlaces;
}

/**
 * Responde la pregunta de Cultivos antes de recibir un subproducto como otros ingresos (`contabilidad.roles_con_enlace`):
 * de los roles pedidos, cuáles tienen enlace general con una cuenta. Solo lee.
 */
export class ResponderRolesConEnlace {
  constructor(private readonly dependencias: Dependencias) {}

  ejecutar(operador: Operador, { roles }: { roles: RolDeCuenta[] }): Promise<{ conEnlace: RolDeCuenta[] }> {
    const { unidadDeTrabajo, enlaces } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const conEnlace: RolDeCuenta[] = [];
      for (const rol of roles) if ((await enlaces.cuentaDe(rol, null)) !== null) conEnlace.push(rol);
      return { conEnlace };
    });
  }
}
