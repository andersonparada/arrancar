import { randomUUID } from 'node:crypto';
import { exigirOperadorVigente } from '../../../compartido/aplicacion/alta-de-la-cuenta.js';
import type { Auditoria } from '../../../compartido/aplicacion/auditoria.js';
import type { ContextoEmpresa } from '../../../compartido/aplicacion/contexto-empresa.js';
import type { Operador } from '../../../compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../compartido/aplicacion/unidad-de-trabajo.js';
import { Identificador } from '../../../compartido/dominio/identificador.js';
import { ContrasenaActualIncorrecta, ContrasenaRepetida } from '../../dominio/errores.js';
import type { Usuario } from '../../dominio/usuario.js';
import { auditarContrasena } from '../auditoria-de-contrasena.js';
import type { ClaseDeCambioAjeno, ContrasenaAjena } from '../contrasena-ajena.js';
import type { FinDelAlta } from '../fin-del-alta.js';
import { otrasCuentasDelUsuario } from '../otras-cuentas-del-usuario.js';
import type { CierreDeSesiones } from '../puertos/cierre-de-sesiones.js';
import type { CifradorDeContrasenas } from '../puertos/cifrador-de-contrasenas.js';
import type { EmpresasDeLaSesion } from '../puertos/empresas-de-la-sesion.js';
import type { PropietariosDeLaCuenta } from '../puertos/propietarios-de-la-cuenta.js';
import type { RepositorioUsuarios } from '../puertos/repositorio-usuarios.js';
import type { RestablecimientoDeContrasena } from '../restablecimiento-de-contrasena.js';
import { usuarioParaModificar, type UsuarioAdministrado } from '../usuario-de-la-cuenta.js';

interface Dependencias {
  unidadDeTrabajo: UnidadDeTrabajo;
  repositorio: RepositorioUsuarios;
  cifrador: CifradorDeContrasenas;
  sesiones: CierreDeSesiones;
  auditoria: Auditoria;
  ajena: ContrasenaAjena;
  propietarios: PropietariosDeLaCuenta;
  empresas: Pick<EmpresasDeLaSesion, 'disponiblesPara'>;
  finDelAlta: FinDelAlta;
  restablecimiento: RestablecimientoDeContrasena;
}

export interface NuevaContrasena {
  usuarioId: string;
  contrasena: string;
  /** Solo la pide quien cambia la suya; quien administra a otro no la conoce. */
  contrasenaActual?: string;
  /** Lo escribe quien restablece la de un propietario o dueño. */
  motivo?: string | undefined;
}

interface Cambio {
  nueva: NuevaContrasena;
  hashContrasena: string;
  otras: readonly ContextoEmpresa[];
  /** Solo al cambiar la propia, que puede terminar un alta (ver `FinDelAlta`). */
  hashInservible: string | null;
}

type Clase = ClaseDeCambioAjeno | 'propia';

/**
 * Asigna una contraseña nueva y cierra todas las sesiones del usuario. Quien cambia la suya debe escribir la actual;
 * quien administra la de otro usuario, no. La que pone soporte, y la de un dueño que restablece la empresa, es
 * temporal: hay que cambiarla al entrar. Todo cambio queda en la auditoría (sin el hash).
 */
export class CambiarContrasena {
  constructor(private readonly dependencias: Dependencias) {}

  /**
   * @throws RecursoNoEncontrado si no trabaja en la cuenta.
   * @throws UsuarioDeVariasCuentas si trabaja para otra cuenta y quien la cambia no puede hacerlo por eso.
   * @throws ContrasenaActualIncorrecta si cambia la suya y la actual falta o no coincide.
   * @throws ContrasenaRepetida si debía cambiarla y escribe la misma.
   * @throws SoporteSoloRecuperaAlPropietario, ContrasenaDeDuenoSoloSoporte o FaltaElMotivoDelRestablecimiento.
   */
  async ejecutar(operador: Operador, pedida: NuevaContrasena): Promise<void> {
    const { unidadDeTrabajo, cifrador, sesiones, empresas } = this.dependencias;
    const nueva = { ...pedida, usuarioId: Identificador.desde(pedida.usuarioId).valor };
    const hashContrasena = await cifrador.cifrar(nueva.contrasena);
    const esLaPropia = nueva.usuarioId === operador.usuarioId;
    const hashInservible = esLaPropia ? await cifrador.cifrar(randomUUID()) : null;
    const otras = await otrasCuentasDelUsuario(empresas, nueva.usuarioId, operador);
    const anulados = await unidadDeTrabajo.ejecutar(operador, () =>
      this.cambiar(operador, { nueva, hashContrasena, otras, hashInservible }),
    );
    for (const usuarioId of [nueva.usuarioId, ...anulados]) await sesiones.cerrarTodasDe(usuarioId);
  }

  /** @returns a quiénes más hay que cerrarles la sesión. */
  private async cambiar(operador: Operador, cambio: Cambio): Promise<string[]> {
    const { repositorio, auditoria } = this.dependencias;
    await this.tomarLasCuentas(operador, cambio);
    const administrado = await usuarioParaModificar(repositorio, cambio.nueva.usuarioId, operador);
    const { usuario, pertenencia } = administrado;
    const clase = await this.revisar(operador, administrado, cambio);
    this.asignar(operador, administrado, { clase, hashContrasena: cambio.hashContrasena });
    await repositorio.actualizarContrasena(usuario);
    await this.anotarLaDeLaEmpresa(operador, clase, usuario);
    const { consecuencias, anulados } = await this.consecuenciasDe(operador, usuario, { ...cambio, clase });
    const detalle = { porSiMismo: pertenencia.esElMismo, ...consecuencias };
    await auditarContrasena(auditoria, { usuario, motivo: cambio.nueva.motivo, detalle });
    return anulados;
  }

  /**
   * Antes de leer al usuario. Quien cambia la suya no se revisa aquí: la contraseña actual, comprobada con la fila ya
   * bloqueada, dice si la que tenía sigue sirviendo.
   */
  private async tomarLasCuentas(operador: Operador, { nueva, otras }: Cambio): Promise<void> {
    const { propietarios } = this.dependencias;
    if (nueva.usuarioId !== operador.usuarioId) {
      await exigirOperadorVigente(propietarios, operador);
      return;
    }
    await propietarios.bloquearParaElCambioPropio([operador.cuentaId, ...otras.map((otra) => otra.cuentaId)]);
  }

  /** Soporte no cuenta: la base ni siquiera le deja escribirlo. */
  private async anotarLaDeLaEmpresa(operador: Operador, clase: Clase, usuario: Usuario): Promise<void> {
    if (operador.esSuperacceso || clase === 'propia') return;
    await this.dependencias.propietarios.anotarContrasenaDeLaEmpresa(usuario.id.valor);
  }

  private async revisar(
    operador: Operador,
    { usuario, pertenencia, otrasCuentas }: UsuarioAdministrado,
    { nueva, otras }: Cambio,
  ): Promise<Clase> {
    const { ajena } = this.dependencias;
    const { usuarioId, motivo } = nueva;
    if (!pertenencia.esElMismo) return ajena.revisar(operador, { usuarioId, motivo, otrasCuentas, otras });
    await this.exigirLaActual(usuario, nueva);
    return 'propia';
  }

  private asignar(
    operador: Operador,
    { usuario, pertenencia }: UsuarioAdministrado,
    { clase, hashContrasena }: { clase: Clase; hashContrasena: string },
  ): void {
    if (clase === 'recuperacion') return usuario.ponerContrasenaTemporal(hashContrasena);
    const temporal = clase === 'de_dueno_por_la_empresa' || (operador.esSuperacceso && !pertenencia.esElMismo);
    usuario.cambiarContrasena(hashContrasena, pertenencia, temporal);
  }

  private async consecuenciasDe(
    operador: Operador,
    usuario: Usuario,
    { clase, nueva, otras, hashInservible }: Cambio & { clase: Clase },
  ): Promise<{ consecuencias: Record<string, boolean | undefined>; anulados: string[] }> {
    const { finDelAlta, restablecimiento } = this.dependencias;
    if (clase === 'propia') return finDelAlta.ejecutar(operador, { usuario, otras, hashInservible: hashInservible! });
    if (clase === 'ajena') return { consecuencias: {}, anulados: [] };
    const hecho = { clase, usuario, motivo: nueva.motivo!, otras };
    return { consecuencias: await restablecimiento.ejecutar(operador, hecho), anulados: [] };
  }

  private async exigirLaActual(usuario: Usuario, { contrasena, contrasenaActual }: NuevaContrasena): Promise<void> {
    const { cifrador, propietarios } = this.dependencias;
    const coincide = await cifrador.coincide(usuario.instantanea().hashContrasena, contrasenaActual ?? '');
    if (!coincide) throw new ContrasenaActualIncorrecta();
    if (contrasena !== contrasenaActual) return;
    const debia = usuario.debeCambiarContrasena || (await propietarios.debeEstrenarAlguna(usuario.id.valor));
    if (debia) throw new ContrasenaRepetida();
  }
}
