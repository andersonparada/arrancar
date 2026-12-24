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
  /** A quienes se les anuló la contraseña temporal; hay que cerrar sus sesiones. */
  anulados: string[];
}

/**
 * Lo que pasa cuando el propietario cambia su contraseña: termina el alta de sus cuentas y, en cada una, las
 * contraseñas temporales que nadie ha cambiado dejan de servir, porque soporte las conoce (SOP-1c). La empresa les pone
 * una nueva.
 */
export class FinDelAlta {
  constructor(private readonly dependencias: Dependencias) {}

  /** Dentro de la unidad de trabajo en curso. */
  async ejecutar(operador: Operador, cambio: CambioDelPropietario): Promise<FinDelAltaProvocado> {
    const { propietarios, aviso } = this.dependencias;
    const { usuario } = cambio;
    const terminadas = await propietarios.terminarLasDelPropietario(usuario.id.valor);
    if (terminadas.length === 0) return { consecuencias: {}, anulados: [] };
    const anulados: string[] = [];
    for (const cuentaId of terminadas) anulados.push(...(await this.anularEn(operador, cuentaId, cambio)));
    const avisadoPorCorreo = await aviso.avisar(operador, { suceso: 'fin_del_alta', usuario });
    return { consecuencias: { terminoElAlta: true, avisadoPorCorreo }, anulados };
  }

  private async anularEn(operador: Operador, cuentaId: string, cambio: CambioDelPropietario): Promise<string[]> {
    const anular = () => this.anularLasDe(cuentaId, cambio.usuario.id.valor);
    if (cuentaId === operador.cuentaId) return anular();
    const otra = cambio.otras.find((contexto) => contexto.cuentaId === cuentaId);
    return otra ? this.dependencias.unidadDeTrabajo.ejecutarEnOtraCuenta(otra, anular) : [];
  }

  private async anularLasDe(cuentaId: string, propietarioId: string): Promise<string[]> {
    const pendientes = await this.dependencias.repositorio.idsConContrasenaTemporalEn(cuentaId);
    const ajenas = pendientes.filter((id) => id !== propietarioId);
    for (const id of ajenas) await this.anular(id);
    return ajenas;
  }

  private async anular(usuarioId: string): Promise<void> {
    const { repositorio, cifrador, auditoria } = this.dependencias;
    const usuario = (await repositorio.buscar(Identificador.desde(usuarioId)))!;
    // Un valor que nadie conoce: la temporal deja de servir.
    usuario.ponerContrasenaTemporal(await cifrador.cifrar(randomUUID()));
    await repositorio.actualizar(usuario);
    const detalle = { porSiMismo: false, anuladaAlTerminarElAlta: true };
    await auditarContrasena(auditoria, { usuario, detalle });
  }
}
