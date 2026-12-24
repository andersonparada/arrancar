import { randomUUID } from 'node:crypto';
import type { Auditoria } from '../../compartido/aplicacion/auditoria.js';
import type { ContextoEmpresa } from '../../compartido/aplicacion/contexto-empresa.js';
import type { Operador } from '../../compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../compartido/aplicacion/unidad-de-trabajo.js';
import { Identificador } from '../../compartido/dominio/identificador.js';
import type { Usuario } from '../dominio/usuario.js';
import { auditarContrasena } from './auditoria-de-contrasena.js';
import type { AvisoAlPropietario } from './puertos/aviso-al-propietario.js';
import type { CifradorDeContrasenas } from './puertos/cifrador-de-contrasenas.js';
import type { PropietariosDeLaCuenta } from './puertos/propietarios-de-la-cuenta.js';
import type { RepositorioUsuarios } from './puertos/repositorio-usuarios.js';

interface Dependencias {
  unidadDeTrabajo: UnidadDeTrabajo;
  repositorio: RepositorioUsuarios;
  propietarios: PropietariosDeLaCuenta;
  cifrador: CifradorDeContrasenas;
  auditoria: Auditoria;
  aviso: AvisoAlPropietario;
}

/** El propietario que acaba de cambiar su contraseña y los contextos de sus otras cuentas. */
export interface CambioDelPropietario {
  usuario: Usuario;
  otras: readonly ContextoEmpresa[];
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

  private cerrarEn(operador: Operador, cuentaId: string, { usuario, otras }: CambioDelPropietario) {
    const cerrar = async (alli: Operador) => ({
      anulados: await this.anularLasDe(cuentaId, usuario.id.valor),
      avisado: await this.dependencias.aviso.avisar(alli, { suceso: 'fin_del_alta', usuario }),
    });
    if (cuentaId === operador.cuentaId) return cerrar(operador);
    const otra = otras.find((contexto) => contexto.cuentaId === cuentaId)!;
    const alli = { ...otra, esSuperacceso: operador.esSuperacceso };
    return this.dependencias.unidadDeTrabajo.ejecutarEnOtraCuenta(otra, () => cerrar(alli));
  }

  private async anularLasDe(cuentaId: string, propietarioId: string): Promise<string[]> {
    const usuarios = await this.dependencias.repositorio.idsDeLaCuenta(cuentaId);
    const anulados: string[] = [];
    for (const id of usuarios.filter((id) => id !== propietarioId)) {
      if (await this.anular(id)) anulados.push(id);
    }
    return anulados;
  }

  /** @returns si se anuló. */
  private async anular(usuarioId: string): Promise<boolean> {
    const { repositorio, cifrador, auditoria } = this.dependencias;
    const usuario = (await repositorio.buscarParaModificar(Identificador.desde(usuarioId)))!;
    if (usuario.esSuperacceso) return false;
    // Un valor que nadie conoce: la que había deja de servir.
    usuario.ponerContrasenaTemporal(await cifrador.cifrar(randomUUID()));
    await repositorio.actualizarContrasena(usuario);
    const detalle = { porSiMismo: false, anuladaAlTerminarElAlta: true };
    await auditarContrasena(auditoria, { usuario, detalle });
    return true;
  }
}
