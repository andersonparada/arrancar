import { AccesoDenegado } from '../../compartido/aplicacion/errores.js';
import { SoporteSoloRecuperaAlPropietario } from '../../compartido/aplicacion/errores.js';
import type { Operador } from '../../compartido/aplicacion/operador.js';
import { DatoInvalido } from '../../compartido/dominio/errores.js';
import type { ConsultaDeDuenos } from './puertos/consulta-de-duenos.js';
import type { PropietariosDeLaCuenta } from './puertos/propietarios-de-la-cuenta.js';

export class ContrasenaDeDuenoSoloSoporte extends AccesoDenegado {
  override readonly codigo = 'contrasena_de_dueno_solo_soporte';

  constructor() {
    super('Es el dueño de una empresa: su contraseña solo la puede restablecer soporte, o él mismo.');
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

interface Dependencias {
  duenos: ConsultaDeDuenos;
  propietarios: PropietariosDeLaCuenta;
}

/** La contraseña que un administrador o soporte le pone a otra persona, y por qué. */
export interface Restablecimiento {
  usuarioId: string;
  motivo?: string | undefined;
}

/** Quién puede ponerle la contraseña a otro. Después del alta, soporte solo recupera al propietario (SOP-1c). */
export class ContrasenaAjena {
  constructor(private readonly dependencias: Dependencias) {}

  /**
   * @returns si es una recuperación: soporte restableciendo al propietario de una cuenta que ya terminó su alta.
   * @throws SoporteSoloRecuperaAlPropietario, ContrasenaDeDuenoSoloSoporte o FaltaElMotivoDelRestablecimiento.
   */
  async revisar(operador: Operador, restablecimiento: Restablecimiento): Promise<boolean> {
    const { propietarios } = this.dependencias;
    const recuperacion = operador.esSuperacceso && (await propietarios.estaTerminada(operador.cuentaId));
    if (recuperacion) await this.exigirPropietario(restablecimiento.usuarioId, operador.cuentaId);
    if (recuperacion && !restablecimiento.motivo) throw new FaltaElMotivoDelRestablecimiento();
    if (!recuperacion) await this.exigirLaReglaDelDueno(operador, restablecimiento);
    return recuperacion;
  }

  private async exigirPropietario(usuarioId: string, cuentaId: string): Promise<void> {
    if (await this.dependencias.propietarios.esPropietario(usuarioId, cuentaId)) return;
    throw new SoporteSoloRecuperaAlPropietario();
  }

  private async exigirLaReglaDelDueno(
    { esSuperacceso }: Operador,
    { usuarioId, motivo }: Restablecimiento,
  ): Promise<void> {
    if (!(await this.dependencias.duenos.esDuenoVigente(usuarioId))) return;
    if (!esSuperacceso) throw new ContrasenaDeDuenoSoloSoporte();
    if (!motivo) throw new FaltaElMotivoDelRestablecimiento();
  }
}
