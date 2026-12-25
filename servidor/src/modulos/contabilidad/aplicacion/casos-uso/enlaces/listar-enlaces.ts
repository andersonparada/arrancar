import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { ROLES_DE_CUENTA, type RolDeCuenta } from '../../../../core/contratos/contabilidad.contratos.js';
import { DEFINICIONES_DE_ROLES, moduloDelRol } from '../../../dominio/roles-de-enlace.js';
import { USO_DE_ROLES } from '../../../dominio/uso-de-roles.js';
import type { EnlaceDto, RolDeEnlaceDto } from '../../dto/enlace.dto.js';
import type { DependenciasDeEnlaces } from './dependencias-de-enlaces.js';

type Usadas = Pick<DependenciasDeEnlaces, 'unidadDeTrabajo' | 'consultas' | 'modulosActivos' | 'nombres'>;

/** El grupo de lo que quedó enlazado y ya no pide ningún módulo activo: se sigue viendo, sin nombrar el apagado. */
const GUARDADOS = { clave: 'guardados', nombre: 'Enlaces que ya estaban guardados' };

/** Los roles de los módulos activos de la cuenta y los que ya tienen cuentas enlazadas, cada uno con sus enlaces. */
export class ListarEnlaces {
  constructor(private readonly dependencias: Usadas) {}

  ejecutar(operador: Operador): Promise<RolDeEnlaceDto[]> {
    const { unidadDeTrabajo, consultas, modulosActivos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const activos = await modulosActivos.de(operador);
      const enlaces = await consultas.listar();
      return ROLES_DE_CUENTA.flatMap((rol) => this.armar(rol, activos, enlaces));
    });
  }

  private armar(rol: RolDeCuenta, activos: ReadonlySet<string>, enlaces: EnlaceDto[]): RolDeEnlaceDto[] {
    const modulo = moduloDelRol(rol, activos);
    const delRol = enlaces.filter((enlace) => enlace.rol === rol);
    if (modulo === null && delRol.length === 0) return [];
    const grupo = modulo === null ? GUARDADOS : { clave: modulo, nombre: this.dependencias.nombres.nombreDe(modulo) };
    const { exige: _exige, ...definicion } = DEFINICIONES_DE_ROLES[rol];
    return [{ rol, ...definicion, ...USO_DE_ROLES[rol], grupo, enlaces: delRol }];
  }
}
