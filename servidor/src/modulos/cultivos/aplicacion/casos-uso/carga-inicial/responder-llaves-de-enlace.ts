import type { LlaveDeEnlace, RolDeCuenta } from '../../../../core/contratos/contabilidad.contratos.js';
import type { LlavesDeCultivos } from '../../puertos/carga-inicial.js';

/** Las dos llaves del rol `perdidas_agricolas`: la pérdida con acta (notarial, de la SAT o denuncia) y la que no la tiene. */
export const LLAVES_DE_PERDIDAS: readonly LlaveDeEnlace[] = [
  { llave: 'con_acta', nombre: 'Pérdida con acta (notarial, de la SAT o denuncia)', activo: true },
  { llave: 'sin_acta', nombre: 'Pérdida sin acta (informe técnico o sin soporte)', activo: true },
];

const ROLES_POR_CULTIVO: readonly RolDeCuenta[] = ['cultivos_en_proceso', 'plantaciones_en_formacion'];
const ROLES_POR_LOCALIDAD: readonly RolDeCuenta[] = [
  'costos_agricolas_por_distribuir',
  'costos_agricolas_no_absorbidos',
];

/**
 * Responde la pregunta `contabilidad.llaves_de_enlace` con lo que Cultivos enlaza a una cuenta contable: sus cultivos (para
 * el cultivo en proceso y las plantaciones en formación) y las localidades (para la bolsa y lo no absorbido) y, para las pérdidas agrícolas, con acta o sin acta. De los demás
 * roles no dice nada.
 */
export class ResponderLlavesDeEnlaceDeCultivos {
  constructor(private readonly llaves: LlavesDeCultivos) {}

  async ejecutar({ rol }: { rol: RolDeCuenta }): Promise<LlaveDeEnlace[] | null> {
    if (rol === 'perdidas_agricolas') return [...LLAVES_DE_PERDIDAS];
    const lista = await this.listar(rol);
    return lista && lista.map(({ id, nombre, activo }) => ({ llave: id, nombre, activo }));
  }

  private listar(rol: RolDeCuenta) {
    if (ROLES_POR_CULTIVO.includes(rol)) return this.llaves.cultivos();
    if (ROLES_POR_LOCALIDAD.includes(rol)) return this.llaves.localidades();
    return null;
  }
}
