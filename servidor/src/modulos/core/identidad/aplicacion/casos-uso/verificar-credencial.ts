import { NombreDeUsuario, NombreDeUsuarioInvalido } from '../../dominio/nombre-de-usuario.js';
import { CredencialIncorrecta, DemasiadosIntentosDeCredencial } from '../../dominio/errores.js';
import type { Usuario } from '../../dominio/usuario.js';
import type { CifradorDeContrasenas } from '../puertos/cifrador-de-contrasenas.js';
import type { LimiteDeIntentos } from '../puertos/limite-de-intentos.js';
import type { RepositorioUsuarios } from '../puertos/repositorio-usuarios.js';
import type { CredencialAVerificar, VerificadorDeCredencial } from '../puertos/verificador-de-credencial.js';
import { aLaVezSinCompartirConexion } from '../../../compartido/aplicacion/concurrencia.js';

interface Dependencias {
  usuarios: RepositorioUsuarios;
  cifrador: CifradorDeContrasenas;
  /** Por usuario y clave (la caja). */
  limite: LimiteDeIntentos;
  /** Por usuario (en todas las claves) y por solicitante; una ventana más larga que la de `limite`. */
  limiteGlobal: LimiteDeIntentos;
}

/** Un intento reservado en un límite: se libera si la credencial resulta buena. */
interface Reserva {
  limite: LimiteDeIntentos;
  clave: string;
  olvidarTodo: boolean;
}

/**
 * A-13: verifica la contraseña de otra persona sin abrir sesión. Reserva el intento antes de verificar (así una ráfaga
 * no se salta el límite) en tres claves: usuario y caja, usuario en general y solicitante. Quien no trabaja en la
 * empresa se rechaza igual que una contraseña mala, para no dar pistas de contraseñas de otras cuentas (CWE-204).
 */
export class VerificarCredencial implements VerificadorDeCredencial {
  constructor(private readonly dependencias: Dependencias) {}

  async verificar(credencial: CredencialAVerificar): Promise<string> {
    const reservas = await this.reservar(credencial);
    const usuarioId = await this.comprobar(credencial);
    if (usuarioId === null) throw new CredencialIncorrecta();
    for (const reserva of reservas) await this.devolver(reserva);
    return usuarioId;
  }

  private async reservar(credencial: CredencialAVerificar): Promise<Reserva[]> {
    const { limite, limiteGlobal } = this.dependencias;
    const nombre = credencial.usuario.trim().toLowerCase();
    const pedidas: Reserva[] = [
      { limite, clave: `${credencial.claveDeLimite}|${nombre}`, olvidarTodo: true },
      { limite: limiteGlobal, clave: `usuario|${credencial.empresaId}|${nombre}`, olvidarTodo: false },
      { limite: limiteGlobal, clave: `solicitante|${credencial.solicitanteId}`, olvidarTodo: false },
    ];
    const reservadas: Reserva[] = [];
    for (const reserva of pedidas) {
      const espera = await reserva.limite.reservar(reserva.clave);
      if (espera !== null) {
        for (const hecha of reservadas) await hecha.limite.liberar(hecha.clave);
        throw new DemasiadosIntentosDeCredencial(espera);
      }
      reservadas.push(reserva);
    }
    return reservadas;
  }

  private devolver({ limite, clave, olvidarTodo }: Reserva): Promise<void> {
    return olvidarTodo ? limite.limpiar(clave) : limite.liberar(clave);
  }

  /** @returns el id del usuario, o `null` si no sirve por cualquier motivo. */
  private async comprobar(credencial: CredencialAVerificar): Promise<string | null> {
    const usuario = await this.buscar(credencial.usuario);
    const [coincide, pertenece] = await aLaVezSinCompartirConexion(
      this.dependencias.cifrador.coincide(usuario?.instantanea().hashContrasena ?? null, credencial.contrasena),
      usuario ? credencial.perteneceALaEmpresa(usuario.id.valor) : false,
    );
    return usuario && coincide && pertenece && this.puedeAutorizar(usuario) ? usuario.id.valor : null;
  }

  /**
   * Soporte no autoriza operaciones de una empresa, un usuario inactivo tampoco, y una contraseña temporal no prueba
   * quién la escribe: la conoce quien la puso (SOP-1c).
   */
  private puedeAutorizar(usuario: Usuario): boolean {
    return usuario.activo && !usuario.esSuperacceso && !usuario.debeCambiarContrasena;
  }

  /** Un nombre mal escrito no existe: se responde igual que a un usuario desconocido. */
  private async buscar(texto: string): Promise<Usuario | null> {
    try {
      return await this.dependencias.usuarios.buscarPorNombre(NombreDeUsuario.crear(texto.trim()));
    } catch (error) {
      if (error instanceof NombreDeUsuarioInvalido) return null;
      throw error;
    }
  }
}
