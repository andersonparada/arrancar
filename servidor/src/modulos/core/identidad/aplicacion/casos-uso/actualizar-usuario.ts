import { auditarCambioDeEstado, type Auditoria } from '../../../compartido/aplicacion/auditoria.js';
import { exigirAltaAbiertaParaSoporte, type EstadoDelAlta } from '../../../compartido/aplicacion/alta-de-la-cuenta.js';
import type { Operador } from '../../../compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../compartido/aplicacion/unidad-de-trabajo.js';
import { crearSiHayTexto } from '../../../compartido/dominio/objeto-valor.js';
import { Correo } from '../../../compartido/dominio/objetos-valor/correo.js';
import type { CambiosDeUsuario, Usuario } from '../../dominio/usuario.js';
import type { AsignadorDeEmpresas } from '../asignador-de-empresas.js';
import type { SolicitudDeCambioDeUsuario } from '../dto/usuario.dto.js';
import type { CierreDeSesiones } from '../puertos/cierre-de-sesiones.js';
import type { RepositorioUsuarios } from '../puertos/repositorio-usuarios.js';
import { usuarioDeLaCuenta, type UsuarioAdministrado } from '../usuario-de-la-cuenta.js';

interface Dependencias {
  unidadDeTrabajo: UnidadDeTrabajo;
  repositorio: RepositorioUsuarios;
  empresas: AsignadorDeEmpresas;
  sesiones: CierreDeSesiones;
  auditoria: Auditoria;
  alta: EstadoDelAlta;
}

export interface CambioDeUsuario {
  usuarioId: string;
  solicitud: SolicitudDeCambioDeUsuario;
}

function cambiosDe({ empresaIds: _empresaIds, correo, ...datos }: SolicitudDeCambioDeUsuario): CambiosDeUsuario {
  return correo === undefined ? datos : { ...datos, correo: crearSiHayTexto(correo, Correo.crear) };
}

/** Lo que se guarda en la auditoría: todo menos el hash de la contraseña. */
function datosVisibles(usuario: Usuario) {
  const { hashContrasena: _hash, ...visibles } = usuario.instantanea();
  return visibles;
}

/** El nombre de usuario no cambia nunca. Al desactivarlo se cierran sus sesiones. */
export class ActualizarUsuario {
  constructor(private readonly dependencias: Dependencias) {}

  /**
   * @throws RecursoNoEncontrado si no trabaja en la cuenta.
   * @throws NoPuedeCambiarseASiMismo o UsuarioDeVariasCuentas si el cambio no está permitido.
   */
  async ejecutar(operador: Operador, { usuarioId, solicitud }: CambioDeUsuario): Promise<void> {
    const { unidadDeTrabajo, repositorio } = this.dependencias;
    await unidadDeTrabajo.ejecutar(operador, async () => {
      await exigirAltaAbiertaParaSoporte(this.dependencias.alta, operador);
      const administrado = await usuarioDeLaCuenta(repositorio, usuarioId, operador);
      const anterior = datosVisibles(administrado.usuario);
      administrado.usuario.cambiar(cambiosDe(solicitud), administrado.pertenencia);
      await repositorio.actualizar(administrado.usuario);
      await auditarCambioDeEstado(this.dependencias.auditoria, {
        recurso: 'core.usuarios',
        registroId: usuarioId,
        anterior,
        activoAntes: anterior.activo,
        activoDespues: administrado.usuario.activo,
      });
      if (solicitud.empresaIds) await this.cambiarEmpresas(operador, administrado, solicitud.empresaIds);
    });
    if (solicitud.activo === false) await this.dependencias.sesiones.cerrarTodasDe(usuarioId);
  }

  private async cambiarEmpresas(
    operador: Operador,
    { usuario, pertenencia }: UsuarioAdministrado,
    empresaIds: readonly string[],
  ): Promise<void> {
    usuario.exigirQueSePuedanCambiarSusAccesos(pertenencia);
    const persona = {
      usuarioId: usuario.id.valor,
      usuario: usuario.instantanea().nombreDeUsuario.valor,
      cuentaId: operador.cuentaId,
    };
    await this.dependencias.empresas.reemplazar(persona, empresaIds);
  }
}
