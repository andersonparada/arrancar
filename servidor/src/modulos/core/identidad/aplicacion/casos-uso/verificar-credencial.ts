import { NombreDeUsuario, NombreDeUsuarioInvalido } from '../../dominio/nombre-de-usuario.js';
import { CredencialIncorrecta, DemasiadosIntentosDeCredencial } from '../../dominio/errores.js';
import type { Usuario } from '../../dominio/usuario.js';
import type { CifradorDeContrasenas } from '../puertos/cifrador-de-contrasenas.js';
import type { LimiteDeIntentos } from '../puertos/limite-de-intentos.js';
import type { RepositorioUsuarios } from '../puertos/repositorio-usuarios.js';
import type { CredencialAVerificar, VerificadorDeCredencial } from '../puertos/verificador-de-credencial.js';

interface Dependencias {
  usuarios: RepositorioUsuarios;
  cifrador: CifradorDeContrasenas;
  limite: LimiteDeIntentos;
}

/** A-13: verifica la contraseña de otra persona sin abrir sesión, con límite de intentos por usuario y clave. */
export class VerificarCredencial implements VerificadorDeCredencial {
  constructor(private readonly dependencias: Dependencias) {}

  async verificar(credencial: CredencialAVerificar): Promise<string> {
    const { limite, cifrador } = this.dependencias;
    const clave = `${credencial.claveDeLimite}|${credencial.usuario.trim().toLowerCase()}`;
    const espera = await limite.segundosDeEspera(clave);
    if (espera !== null) throw new DemasiadosIntentosDeCredencial(espera);

    const usuario = await this.buscar(credencial.usuario);
    const coincide = await cifrador.coincide(usuario?.instantanea().hashContrasena ?? null, credencial.contrasena);
    if (!usuario || !coincide || !this.puedeAutorizar(usuario)) {
      await limite.registrarFallo(clave);
      throw new CredencialIncorrecta();
    }
    await limite.limpiar(clave);
    return usuario.id.valor;
  }

  /** Soporte no autoriza operaciones de una empresa y un usuario inactivo tampoco. */
  private puedeAutorizar(usuario: Usuario): boolean {
    return usuario.activo && !usuario.esSuperacceso;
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
