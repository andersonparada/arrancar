import type { Auditoria } from '../../compartido/aplicacion/auditoria.js';
import type { ContextoEmpresa } from '../../compartido/aplicacion/contexto-empresa.js';
import type { Operador } from '../../compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../compartido/aplicacion/unidad-de-trabajo.js';
import { Identificador } from '../../compartido/dominio/identificador.js';
import type { Usuario } from '../dominio/usuario.js';
import { auditarContrasena } from './auditoria-de-contrasena.js';
import type { AvisoAlPropietario } from './puertos/aviso-al-propietario.js';
import type { PropietariosDeLaCuenta } from './puertos/propietarios-de-la-cuenta.js';
import type { RepositorioUsuarios } from './puertos/repositorio-usuarios.js';

interface Dependencias {
  unidadDeTrabajo: UnidadDeTrabajo;
  repositorio: RepositorioUsuarios;
  propietarios: PropietariosDeLaCuenta;
  auditoria: Auditoria;
  aviso: AvisoAlPropietario;
}

/** El propietario que acaba de cambiar su contraseña y los contextos de sus otras cuentas. */
export interface CambioDelPropietario {
  usuario: Usuario;
  otras: readonly ContextoEmpresa[];
  /**
   * El hash de un valor que nadie conoce, para anular a los demás. Se calcula antes de la transacción: uno por usuario,
   * con la cuenta tomada, hacía esperar a toda escritura de usuarios y roles.
   */
  hashInservible: string;
}

export interface FinDelAltaProvocado {
  consecuencias: { terminoElAlta?: true; avisadoPorCorreo?: boolean };
  /** A quienes se les anuló la contraseña; hay que cerrar sus sesiones. */
  anulados: string[];
}

/**
 * Lo que pasa cuando el propietario cambia su contraseña: termina el alta de sus cuentas y, en cada una, dejan de
 * servir las contraseñas de todos los demás usuarios, porque soporte las puso o pudo ponerlas, aunque ya las hayan
 * cambiado (pudo ser él quien entró primero). La empresa les pone una nueva y a quienes tienen acceso total se les
 * avisa (SOP-1c). Solo termina las cuentas donde puede anular: una inactiva queda abierta.
 */
export class FinDelAlta {
  constructor(private readonly dependencias: Dependencias) {}

  /** Dentro de la unidad de trabajo en curso. */
  async ejecutar(operador: Operador, cambio: CambioDelPropietario): Promise<FinDelAltaProvocado> {
    const { propietarios } = this.dependencias;
    const alcanzables = [operador.cuentaId, ...cambio.otras.map((contexto) => contexto.cuentaId)];
    const terminadas = await propietarios.terminarLasDelPropietario(cambio.usuario.id.valor, alcanzables);
    if (terminadas.length === 0) return { consecuencias: {}, anulados: [] };
    const anulados: string[] = [];
    let avisadoPorCorreo = false;
    for (const cuentaId of terminadas) {
      const hecho = await this.cerrarEn(operador, cuentaId, cambio);
      anulados.push(...hecho.anulados);
      if (hecho.avisado) avisadoPorCorreo = true;
    }
    return { consecuencias: { terminoElAlta: true, avisadoPorCorreo }, anulados };
  }

  private cerrarEn(operador: Operador, cuentaId: string, cambio: CambioDelPropietario) {
    const { usuario, otras } = cambio;
    const cerrar = async (alli: Operador) => ({
      anulados: await this.anularLasDe(cuentaId, cambio),
      avisado: await this.dependencias.aviso.avisar(alli, { suceso: 'fin_del_alta', usuario }),
    });
    if (cuentaId === operador.cuentaId) return cerrar(operador);
    const otra = otras.find((contexto) => contexto.cuentaId === cuentaId)!;
    const alli = { ...otra, esSuperacceso: operador.esSuperacceso };
    return this.dependencias.unidadDeTrabajo.ejecutarEnOtraCuenta(otra, () => cerrar(alli));
  }

  private async anularLasDe(cuentaId: string, { usuario, hashInservible }: CambioDelPropietario): Promise<string[]> {
    const usuarios = await this.dependencias.repositorio.idsDeLaCuenta(cuentaId);
    const anulados: string[] = [];
    for (const id of usuarios.filter((id) => id !== usuario.id.valor)) {
      if (await this.anular(id, hashInservible)) anulados.push(id);
    }
    return anulados;
  }

  /** @returns si se anuló. */
  private async anular(usuarioId: string, hashInservible: string): Promise<boolean> {
    const { repositorio, auditoria } = this.dependencias;
    const usuario = (await repositorio.buscarParaModificar(Identificador.desde(usuarioId)))!;
    if (usuario.esSuperacceso) return false;
    // La que había deja de servir.
    usuario.ponerContrasenaTemporal(hashInservible);
    await repositorio.actualizarContrasena(usuario);
    const detalle = { porSiMismo: false, anuladaAlTerminarElAlta: true };
    await auditarContrasena(auditoria, { usuario, detalle });
    return true;
  }
}
