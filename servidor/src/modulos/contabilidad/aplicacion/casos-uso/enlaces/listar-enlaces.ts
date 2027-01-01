import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { ROLES_DE_CUENTA, type RolDeCuenta } from '../../../../core/contratos/contabilidad.contratos.js';
import { DEFINICIONES_DE_ROLES, moduloDelRol } from '../../../dominio/roles-de-enlace.js';
import { USO_DE_ROLES } from '../../../dominio/uso-de-roles.js';
import type { EnlaceDto, RolDeEnlaceDto } from '../../dto/enlace.dto.js';
import type { DependenciasDeEnlaces } from './dependencias-de-enlaces.js';

type Usadas = Pick<
  DependenciasDeEnlaces,
  'unidadDeTrabajo' | 'consultas' | 'modulosActivos' | 'nombres' | 'rolesEnUso'
>;

interface Situacion {
  activos: ReadonlySet<string>;
  enlaces: EnlaceDto[];
  /** Los roles que la empresa ya usa: hacen falta aunque en general dependan de la operación. */
  enUso: ReadonlySet<RolDeCuenta>;
}

/** El grupo de lo que quedó enlazado y ya no pide ningún módulo activo: se sigue viendo, sin nombrar el apagado. */
const GUARDADOS = { clave: 'guardados', nombre: 'Enlaces que ya estaban guardados' };

/** Los roles de los módulos activos de la cuenta y los que ya tienen cuentas enlazadas, cada uno con sus enlaces. */
export class ListarEnlaces {
  constructor(private readonly dependencias: Usadas) {}

  ejecutar(operador: Operador): Promise<RolDeEnlaceDto[]> {
    const { unidadDeTrabajo, consultas, modulosActivos, rolesEnUso } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const situacion = {
        activos: await modulosActivos.de(operador),
        enlaces: await consultas.listar(),
        enUso: await rolesEnUso.de(operador),
      };
      return ROLES_DE_CUENTA.flatMap((rol) => this.armar(rol, situacion));
    });
  }

  private armar(rol: RolDeCuenta, { activos, enlaces, enUso }: Situacion): RolDeEnlaceDto[] {
    const modulo = moduloDelRol(rol, activos);
    const delRol = enlaces.filter((enlace) => enlace.rol === rol);
    if (modulo === null && delRol.length === 0) return [];
    const grupo = modulo === null ? GUARDADOS : { clave: modulo, nombre: this.dependencias.nombres.nombreDe(modulo) };
    const { exige: _exige, ...definicion } = DEFINICIONES_DE_ROLES[rol];
    const marcas = enUso.has(rol) ? { haceFalta: true, segunOperacion: false } : {};
    return [{ rol, ...definicion, ...USO_DE_ROLES[rol], ...marcas, grupo, enlaces: delRol }];
  }
}
