import type { LlaveDeEnlace, RolDeCuenta } from '../../../../core/contratos/contabilidad.contratos.js';
import type { LlavesDeCultivos } from '../../puertos/carga-inicial.js';

const ROLES_POR_CULTIVO: readonly RolDeCuenta[] = ['cultivos_en_proceso', 'plantaciones_en_formacion'];
const ROLES_POR_LOCALIDAD: readonly RolDeCuenta[] = [
  'costos_agricolas_por_distribuir',
  'costos_agricolas_no_absorbidos',
];

/**
 * Responde la pregunta `contabilidad.llaves_de_enlace` con lo que Cultivos enlaza a una cuenta contable: sus cultivos (para
 * el cultivo en proceso y las plantaciones en formación) y las localidades (para la bolsa y lo no absorbido). De los demás
 * roles no dice nada.
 */
export class ResponderLlavesDeEnlaceDeCultivos {
  constructor(private readonly llaves: LlavesDeCultivos) {}

  async ejecutar({ rol }: { rol: RolDeCuenta }): Promise<LlaveDeEnlace[] | null> {
    const lista = await this.listar(rol);
    return lista && lista.map(({ id, nombre, activo }) => ({ llave: id, nombre, activo }));
  }

  private listar(rol: RolDeCuenta) {
    if (ROLES_POR_CULTIVO.includes(rol)) return this.llaves.cultivos();
    if (ROLES_POR_LOCALIDAD.includes(rol)) return this.llaves.localidades();
    return null;
  }
}
