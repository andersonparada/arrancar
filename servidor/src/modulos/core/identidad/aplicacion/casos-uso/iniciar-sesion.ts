import { NombreDeUsuario, NombreDeUsuarioInvalido } from '../../dominio/nombre-de-usuario.js';
import type { Usuario } from '../../dominio/usuario.js';
import type { VigenciaDeSesion } from '../../dominio/vigencia-de-sesion.js';
import { CredencialesIncorrectas } from '../errores-de-inicio-de-sesion.js';
import type { FrenoDeInicioDeSesion } from '../freno-de-inicio-de-sesion.js';
import type { CifradorDeContrasenas } from '../puertos/cifrador-de-contrasenas.js';
import type { RepositorioSesiones, TokensDeSesion } from '../puertos/repositorio-sesiones.js';
import type { RepositorioUsuarios } from '../puertos/repositorio-usuarios.js';

interface Dependencias {
  usuarios: RepositorioUsuarios;
  cifrador: CifradorDeContrasenas;
  sesiones: RepositorioSesiones;
  tokens: TokensDeSesion;
  vigencia: VigenciaDeSesion;
  freno: FrenoDeInicioDeSesion;
}

export interface Credenciales {
  usuario: string;
  contrasena: string;
  direccionIp: string | null;
  agenteUsuario: string | null;
}

export interface SesionAbierta {
  /** En claro: solo viaja en la cookie. */
  token: string;
  expiraEn: Date;
}

const LARGO_MAXIMO_DEL_AGENTE = 300;

export class IniciarSesion {
  constructor(private readonly dependencias: Dependencias) {}

  /**
   * El intento se reserva en el freno antes de verificar: una ráfaga no se lo salta.
   * @throws NoAutenticado con el mismo mensaje sea cual sea el dato que no coincide.
   * @throws DemasiadosIntentosDeInicioDeSesion si ese nombre, exista o no, lleva muchos fallos seguidos.
   */
  async ejecutar(credenciales: Credenciales): Promise<SesionAbierta> {
    const nombre = credenciales.usuario.trim().toLowerCase();
    const usuario = await this.buscar(nombre);
    const usuarioConocido = usuario ? nombre : null;
    const intento = { nombre, usuarioConocido, direccionIp: credenciales.direccionIp };
    const acertar = await this.dependencias.freno.reservar(intento);
    const hash = usuario?.instantanea().hashContrasena ?? null;
    const coincide = await this.dependencias.cifrador.coincide(hash, credenciales.contrasena);
    if (!usuario || !hash || !coincide || !usuario.activo) throw new CredencialesIncorrectas(usuarioConocido);
    const sesion = await this.abrir(usuario, hash, credenciales);
    await acertar();
    await this.dependencias.usuarios.registrarAcceso(usuario.id);
    return sesion;
  }

  /** La contraseña pudo cambiar mientras se comprobaba: entonces ya no abre sesión (SOP-1d). */
  private async abrir(usuario: Usuario, hashVerificado: string, credenciales: Credenciales): Promise<SesionAbierta> {
    const { sesiones, tokens, vigencia } = this.dependencias;
    const token = tokens.nuevo();
    const expiraEn = vigencia.vencimientoDesde(new Date());
    const abierta = await sesiones.abrir({
      huella: tokens.huellaDe(token),
      usuarioId: usuario.id.valor,
      hashVerificado,
      direccionIp: credenciales.direccionIp,
      agenteUsuario: credenciales.agenteUsuario?.slice(0, LARGO_MAXIMO_DEL_AGENTE) ?? null,
      expiraEn,
    });
    if (!abierta) throw new CredencialesIncorrectas(credenciales.usuario.trim().toLowerCase());
    return { token, expiraEn };
  }

  /** Un nombre mal escrito no existe: se responde igual que a un usuario desconocido. */
  private async buscar(texto: string): Promise<Usuario | null> {
    try {
      return await this.dependencias.usuarios.buscarPorNombre(NombreDeUsuario.crear(texto));
    } catch (error) {
      if (error instanceof NombreDeUsuarioInvalido) return null;
      throw error;
    }
  }
}
