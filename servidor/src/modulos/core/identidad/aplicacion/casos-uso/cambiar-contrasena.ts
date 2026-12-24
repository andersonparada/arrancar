import type { Auditoria } from '../../../compartido/aplicacion/auditoria.js';
import type { Operador } from '../../../compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../compartido/aplicacion/unidad-de-trabajo.js';
import { ContrasenaActualIncorrecta, ContrasenaRepetida } from '../../dominio/errores.js';
import type { Usuario } from '../../dominio/usuario.js';
import type { ContrasenaAjena } from '../contrasena-ajena.js';
import type { AvisoAlPropietario } from '../puertos/aviso-al-propietario.js';
import type { CierreDeSesiones } from '../puertos/cierre-de-sesiones.js';
import type { CifradorDeContrasenas } from '../puertos/cifrador-de-contrasenas.js';
import type { PropietariosDeLaCuenta } from '../puertos/propietarios-de-la-cuenta.js';
import type { RepositorioUsuarios } from '../puertos/repositorio-usuarios.js';
import { usuarioDeLaCuenta, type UsuarioAdministrado } from '../usuario-de-la-cuenta.js';

interface Dependencias {
  unidadDeTrabajo: UnidadDeTrabajo;
  repositorio: RepositorioUsuarios;
  cifrador: CifradorDeContrasenas;
  sesiones: CierreDeSesiones;
  auditoria: Auditoria;
  ajena: ContrasenaAjena;
  propietarios: PropietariosDeLaCuenta;
  aviso: AvisoAlPropietario;
}

export interface NuevaContrasena {
  usuarioId: string;
  contrasena: string;
  /** Solo la pide quien cambia la suya; quien administra a otro no la conoce. */
  contrasenaActual?: string;
  /** Lo escribe soporte al restablecer la de un propietario o dueño. */
  motivo?: string | undefined;
}

/** Lo que el cambio provocó además de la contraseña; queda en la auditoría. */
interface Consecuencias {
  recuperacion?: true;
  terminoElAlta?: true;
  avisadoPorCorreo?: boolean;
}

/**
 * Asigna una contraseña nueva y cierra todas las sesiones del usuario. Quien cambia la suya debe escribir la actual;
 * quien administra la de otro usuario, no. La que pone soporte es temporal: hay que cambiarla al entrar. Todo cambio
 * queda en la auditoría (sin el hash): saber que otra persona puso la contraseña de alguien impide que sirva de segunda
 * persona sin que él la haya cambiado (§24.8-K).
 */
export class CambiarContrasena {
  constructor(private readonly dependencias: Dependencias) {}

  /**
   * @throws RecursoNoEncontrado si no trabaja en la cuenta.
   * @throws UsuarioDeVariasCuentas si trabaja para otra cuenta y no es él quien la cambia.
   * @throws ContrasenaActualIncorrecta si cambia la suya y la actual falta o no coincide.
   * @throws ContrasenaRepetida si debía cambiarla y escribe la misma.
   * @throws SoporteSoloRecuperaAlPropietario, ContrasenaDeDuenoSoloSoporte o FaltaElMotivoDelRestablecimiento.
   */
  async ejecutar(operador: Operador, nueva: NuevaContrasena): Promise<void> {
    const { unidadDeTrabajo, repositorio, cifrador, sesiones } = this.dependencias;
    const hashContrasena = await cifrador.cifrar(nueva.contrasena);
    await unidadDeTrabajo.ejecutar(operador, async () => {
      const administrado = await usuarioDeLaCuenta(repositorio, nueva.usuarioId, operador);
      const { usuario, pertenencia } = administrado;
      const recuperacion = await this.revisar(operador, administrado, nueva);
      usuario.cambiarContrasena(hashContrasena, pertenencia, operador.esSuperacceso && !pertenencia.esElMismo);
      await repositorio.actualizar(usuario);
      const consecuencias = await this.avisarSiHaceFalta(operador, { usuario, recuperacion, nueva });
      await this.auditar(administrado, nueva, consecuencias);
    });
    await sesiones.cerrarTodasDe(nueva.usuarioId);
  }

  /** @returns si es una recuperación del propietario por soporte. */
  private async revisar(
    operador: Operador,
    { usuario, pertenencia }: UsuarioAdministrado,
    nueva: NuevaContrasena,
  ): Promise<boolean> {
    if (!pertenencia.esElMismo) return this.dependencias.ajena.revisar(operador, nueva);
    await this.exigirLaActual(usuario, nueva);
    return false;
  }

  /** El alta termina cuando el propietario cambia él mismo su contraseña; soporte recuperándolo no la reabre. */
  private async avisarSiHaceFalta(
    operador: Operador,
    { usuario, recuperacion, nueva }: { usuario: Usuario; recuperacion: boolean; nueva: NuevaContrasena },
  ): Promise<Consecuencias> {
    const { aviso, propietarios } = this.dependencias;
    if (recuperacion) {
      const motivo = nueva.motivo!;
      const avisadoPorCorreo = await aviso.avisar(operador, { suceso: 'recuperacion', usuario, motivo });
      return { recuperacion: true, avisadoPorCorreo };
    }
    const esLaPropia = operador.usuarioId === nueva.usuarioId;
    if (!esLaPropia || !(await propietarios.terminarLasDelPropietario(nueva.usuarioId))) return {};
    const avisadoPorCorreo = await aviso.avisar(operador, { suceso: 'fin_del_alta', usuario });
    return { terminoElAlta: true, avisadoPorCorreo };
  }

  private auditar(
    { usuario, pertenencia }: UsuarioAdministrado,
    { usuarioId, motivo }: NuevaContrasena,
    consecuencias: Consecuencias,
  ): Promise<void> {
    const nombre = usuario.instantanea().nombreDeUsuario.valor;
    return this.dependencias.auditoria.registrar({
      recurso: 'core.usuarios',
      registroId: usuarioId,
      accion: 'cambiar_contrasena',
      anterior: { usuarioId, usuario: nombre, porSiMismo: pertenencia.esElMismo, ...consecuencias },
      motivo: motivo ?? null,
    });
  }

  private async exigirLaActual(usuario: Usuario, { contrasena, contrasenaActual }: NuevaContrasena): Promise<void> {
    const { hashContrasena } = usuario.instantanea();
    const coincide = await this.dependencias.cifrador.coincide(hashContrasena, contrasenaActual ?? '');
    if (!coincide) throw new ContrasenaActualIncorrecta();
    if (usuario.debeCambiarContrasena && contrasena === contrasenaActual) throw new ContrasenaRepetida();
  }
}
