import type { Auditoria } from '../../../compartido/aplicacion/auditoria.js';
import { AccesoDenegado } from '../../../compartido/aplicacion/errores.js';
import type { Operador } from '../../../compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../compartido/aplicacion/unidad-de-trabajo.js';
import { DatoInvalido } from '../../../compartido/dominio/errores.js';
import { ContrasenaActualIncorrecta } from '../../dominio/errores.js';
import type { CierreDeSesiones } from '../puertos/cierre-de-sesiones.js';
import type { CifradorDeContrasenas } from '../puertos/cifrador-de-contrasenas.js';
import type { ConsultaDeDuenos } from '../puertos/consulta-de-duenos.js';
import type { RepositorioUsuarios } from '../puertos/repositorio-usuarios.js';
import { usuarioDeLaCuenta } from '../usuario-de-la-cuenta.js';

interface Dependencias {
  unidadDeTrabajo: UnidadDeTrabajo;
  repositorio: RepositorioUsuarios;
  cifrador: CifradorDeContrasenas;
  sesiones: CierreDeSesiones;
  auditoria: Auditoria;
  duenos: ConsultaDeDuenos;
}

export class ContrasenaDeDuenoSoloSoporte extends AccesoDenegado {
  override readonly codigo = 'contrasena_de_dueno_solo_soporte';

  constructor() {
    super('Es el dueño de una empresa: su contraseña solo la puede restablecer soporte, o él mismo.');
  }
}

export class FaltaElMotivoDelRestablecimiento extends DatoInvalido {
  readonly codigo = 'falta_el_motivo_del_restablecimiento';

  constructor() {
    super('Es el dueño de una empresa: escriba por qué se restablece su contraseña.', [
      { campo: 'motivo', mensaje: 'Obligatorio para la contraseña de un dueño.' },
    ]);
  }
}

/** La contraseña que un administrador o soporte le pone a alguien, y por qué. */
interface Restablecimiento {
  usuarioId: string;
  esElMismo: boolean;
  motivo?: string | undefined;
}

export interface NuevaContrasena {
  usuarioId: string;
  contrasena: string;
  /** Solo la pide quien cambia la suya; quien administra a otro no la conoce. */
  contrasenaActual?: string;
  /** Lo escribe soporte al restablecer la de un dueño. */
  motivo?: string | undefined;
}

/**
 * Asigna una contraseña nueva y cierra todas las sesiones del usuario. Quien cambia la suya debe escribir la actual;
 * quien administra la de otro usuario, no. Todo cambio queda en la auditoría (sin el hash): saber que otra persona
 * puso la contraseña de alguien impide que sirva de segunda persona sin que él la haya cambiado (§24.8-K).
 */
export class CambiarContrasena {
  constructor(private readonly dependencias: Dependencias) {}

  /**
   * @throws RecursoNoEncontrado si no trabaja en la cuenta.
   * @throws UsuarioDeVariasCuentas si trabaja para otra cuenta y no es él quien la cambia.
   * @throws ContrasenaActualIncorrecta si cambia la suya y la actual falta o no coincide.
   * @throws ContrasenaDeDuenoSoloSoporte si es dueño de alguna empresa y no la cambia él ni soporte.
   * @throws FaltaElMotivoDelRestablecimiento si soporte restablece la de un dueño sin decir por qué.
   */
  async ejecutar(operador: Operador, nueva: NuevaContrasena): Promise<void> {
    const { usuarioId, contrasena, contrasenaActual, motivo } = nueva;
    const { unidadDeTrabajo, repositorio, cifrador, sesiones } = this.dependencias;
    const hashContrasena = await cifrador.cifrar(contrasena);
    await unidadDeTrabajo.ejecutar(operador, async () => {
      const { usuario, pertenencia } = await usuarioDeLaCuenta(repositorio, usuarioId, operador);
      if (pertenencia.esElMismo) await this.exigirLaActual(usuario.instantanea().hashContrasena, contrasenaActual);
      await this.exigirQueLaPuedaPoner(operador, { usuarioId, esElMismo: pertenencia.esElMismo, motivo });
      usuario.cambiarContrasena(hashContrasena, pertenencia);
      await repositorio.actualizar(usuario);
      await this.dependencias.auditoria.registrar({
        recurso: 'core.usuarios',
        registroId: usuarioId,
        accion: 'cambiar_contrasena',
        anterior: {
          usuarioId,
          usuario: usuario.instantanea().nombreDeUsuario.valor,
          porSiMismo: pertenencia.esElMismo,
        },
        motivo: motivo ?? null,
      });
    });
    await sesiones.cerrarTodasDe(usuarioId);
  }

  private async exigirQueLaPuedaPoner(
    { esSuperacceso }: Operador,
    { usuarioId, esElMismo, motivo }: Restablecimiento,
  ): Promise<void> {
    if (esElMismo || !(await this.dependencias.duenos.esDuenoVigente(usuarioId))) return;
    if (!esSuperacceso) throw new ContrasenaDeDuenoSoloSoporte();
    if (!motivo) throw new FaltaElMotivoDelRestablecimiento();
  }

  private async exigirLaActual(hashGuardado: string, contrasenaActual: string | undefined): Promise<void> {
    const coincide = await this.dependencias.cifrador.coincide(hashGuardado, contrasenaActual ?? '');
    if (!coincide) throw new ContrasenaActualIncorrecta();
  }
}
