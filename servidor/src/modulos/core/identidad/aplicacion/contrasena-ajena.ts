import { AccesoDenegado, SoporteSoloRecuperaAlPropietario } from '../../compartido/aplicacion/errores.js';
import type { ContextoEmpresa } from '../../compartido/aplicacion/contexto-empresa.js';
import type { Operador } from '../../compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../compartido/aplicacion/unidad-de-trabajo.js';
import { DatoInvalido } from '../../compartido/dominio/errores.js';
import { UsuarioDeVariasCuentas } from '../dominio/errores.js';
import type { ConsultaDeDuenos } from './puertos/consulta-de-duenos.js';
import type { PropietariosDeLaCuenta } from './puertos/propietarios-de-la-cuenta.js';

export class ContrasenaDeDuenoSoloSoporte extends AccesoDenegado {
  override readonly codigo = 'contrasena_de_dueno_solo_soporte';

  constructor() {
    super(
      'Es el dueño de una empresa: su contraseña la cambia él mismo o la restablece soporte. Si soporte no lo puede ' +
        'recuperar, la restablece quien tenga acceso total en la cuenta.',
    );
  }
}

export class FaltaElMotivoDelRestablecimiento extends DatoInvalido {
  readonly codigo = 'falta_el_motivo_del_restablecimiento';

  constructor() {
    super('Escriba por qué se restablece la contraseña del propietario o del dueño.', [
      { campo: 'motivo', mensaje: 'Obligatorio para la contraseña de un propietario o dueño.' },
    ]);
  }
}

const SOLO_EMPLEADO_EN_OTRA =
  'Este usuario trabaja también en otra cuenta donde soporte no lo puede recuperar, aunque allí tenga un rol: soporte ' +
  'no le puede cambiar la contraseña.';
const UNA_CUENTA_INACTIVA =
  'Una de sus cuentas, o todas las empresas de esa cuenta, está inactiva: reactívela, recupere al usuario y vuelva a ' +
  'inactivarla.';

interface Dependencias {
  unidadDeTrabajo: UnidadDeTrabajo;
  duenos: ConsultaDeDuenos;
  propietarios: PropietariosDeLaCuenta;
}

/** La contraseña que un administrador o soporte le pone a otra persona, y por qué. */
export interface Restablecimiento {
  usuarioId: string;
  motivo?: string | undefined;
  /** En cuántas cuentas más trabaja. */
  otrasCuentas: number;
  /** Un contexto por cada una de esas cuentas que está activa. */
  otras: readonly ContextoEmpresa[];
}

/**
 * `ajena`: la de un usuario cualquiera. `recuperacion`: soporte restablece al propietario. `de_dueno_por_la_empresa`:
 * la empresa restablece a un dueño que soporte ya no puede recuperar.
 */
export type ClaseDeCambioAjeno = 'ajena' | 'recuperacion' | 'de_dueno_por_la_empresa';

/**
 * Quién puede ponerle la contraseña a otro (SOP-1c). Después del alta, soporte solo recupera a quien
 * `soportePuedeRecuperar`; a quien trabaja en varias cuentas, solo si puede en todas. A un dueño que soporte no recupera le restablece la
 * contraseña quien tenga acceso total: siempre hay alguien que puede.
 */
export class ContrasenaAjena {
  constructor(private readonly dependencias: Dependencias) {}

  /**
   * @throws SoporteSoloRecuperaAlPropietario, UsuarioDeVariasCuentas, ContrasenaDeDuenoSoloSoporte o
   * FaltaElMotivoDelRestablecimiento.
   */
  revisar(operador: Operador, restablecimiento: Restablecimiento): Promise<ClaseDeCambioAjeno> {
    return operador.esSuperacceso
      ? this.deSoporte(operador, restablecimiento)
      : this.deLaEmpresa(operador, restablecimiento);
  }

  private async deSoporte(operador: Operador, restablecimiento: Restablecimiento): Promise<ClaseDeCambioAjeno> {
    const { propietarios, duenos } = this.dependencias;
    const { usuarioId, motivo, otrasCuentas } = restablecimiento;
    if (otrasCuentas === 0 && !(await propietarios.estaTerminada(operador.cuentaId))) {
      if (!motivo && (await duenos.esDuenoVigente(usuarioId))) throw new FaltaElMotivoDelRestablecimiento();
      return 'ajena';
    }
    await this.exigirPropietarioEnTodas(operador, restablecimiento);
    if (!motivo) throw new FaltaElMotivoDelRestablecimiento();
    return 'recuperacion';
  }

  private async exigirPropietarioEnTodas(operador: Operador, restablecimiento: Restablecimiento): Promise<void> {
    const impedimento = await this.impedimentoParaRecuperar(operador, restablecimiento);
    if (impedimento) throw impedimento;
  }

  /**
   * Por qué soporte no puede recuperar a este usuario con el alta terminada, o `null` si puede. Dentro de la unidad de
   * trabajo en curso; lo usan el restablecimiento y la pantalla, para que ofrezca justo lo que se acepta.
   */
  async impedimentoParaRecuperar(
    { cuentaId }: Operador,
    { usuarioId, otrasCuentas, otras }: Restablecimiento,
  ): Promise<Error | null> {
    const { propietarios } = this.dependencias;
    if (!(await propietarios.soportePuedeRecuperar(usuarioId, cuentaId))) {
      return otrasCuentas > 0
        ? new UsuarioDeVariasCuentas(SOLO_EMPLEADO_EN_OTRA)
        : new SoporteSoloRecuperaAlPropietario();
    }
    if (!(await this.puedeEnLasOtras(usuarioId, otras))) return new UsuarioDeVariasCuentas(SOLO_EMPLEADO_EN_OTRA);
    // Una cuenta que no se puede revisar (inactiva) no se da por buena, y se dice que es por eso.
    return otras.length !== otrasCuentas ? new UsuarioDeVariasCuentas(UNA_CUENTA_INACTIVA) : null;
  }

  private async puedeEnLasOtras(usuarioId: string, otras: readonly ContextoEmpresa[]): Promise<boolean> {
    const { propietarios, unidadDeTrabajo } = this.dependencias;
    for (const otra of otras) {
      const puede = await unidadDeTrabajo.ejecutarEnOtraCuenta(otra, () =>
        propietarios.soportePuedeRecuperar(usuarioId, otra.cuentaId),
      );
      if (!puede) return false;
    }
    return true;
  }

  private async deLaEmpresa(operador: Operador, { usuarioId, motivo }: Restablecimiento): Promise<ClaseDeCambioAjeno> {
    if (!(await this.dependencias.duenos.esDuenoVigente(usuarioId))) return 'ajena';
    if (!(await this.soloLaEmpresaPuede(operador, usuarioId))) throw new ContrasenaDeDuenoSoloSoporte();
    if (!motivo) throw new FaltaElMotivoDelRestablecimiento();
    return 'de_dueno_por_la_empresa';
  }

  private async soloLaEmpresaPuede({ usuarioId, cuentaId }: Operador, duenoId: string): Promise<boolean> {
    const { propietarios } = this.dependencias;
    return (
      (await propietarios.estaTerminada(cuentaId)) &&
      !(await propietarios.soportePuedeRecuperar(duenoId, cuentaId)) &&
      (await propietarios.tieneAccesoTotal(usuarioId, cuentaId))
    );
  }
}
