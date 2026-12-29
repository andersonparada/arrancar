import type { SecretoCifrado } from '../../core/secretos/aplicacion/puertos/cifrador-de-secretos.js';
import type {
  CambiosDeConexion,
  CredencialGuardada,
  NuevaConexion,
  RepositorioDeConexiones,
} from '../aplicacion/puertos/repositorio-de-conexiones.js';
import type { Conexion } from '../dominio/conexion.js';

export const conexionDePrueba = (cambios: Partial<Conexion> = {}): Conexion => ({
  id: 'c1',
  nombre: 'Mi certificador',
  certificador: 'traductor',
  uso: 'pruebas',
  esDePractica: false,
  estado: 'borrador',
  nitDelEmisor: null,
  detenidaEn: null,
  motivoDeDetencion: null,
  probadaEn: null,
  resultadoDeLaPrueba: null,
  fechaDelContrato: null,
  ...cambios,
});

export class ConexionesEnMemoria implements RepositorioDeConexiones {
  conexiones: Conexion[] = [];
  guardadas: CredencialGuardada[] = [];

  consultar(id: string): Promise<Conexion | null> {
    return this.buscar(id);
  }

  async listar(): Promise<Conexion[]> {
    return this.conexiones;
  }

  async buscar(id: string): Promise<Conexion | null> {
    const conexion = this.conexiones.find((una) => una.id === id);
    return conexion ? { ...conexion } : null;
  }

  async crear(nueva: NuevaConexion): Promise<Conexion> {
    const conexion = conexionDePrueba({ ...nueva, id: `c${this.conexiones.length + 1}` });
    this.conexiones.push(conexion);
    return conexion;
  }

  async cambiar(id: string, cambios: CambiosDeConexion): Promise<void> {
    this.conexiones = this.conexiones.map((una) => (una.id === id ? { ...una, ...cambios } : una));
  }

  async credenciales(conexionId?: string): Promise<CredencialGuardada[]> {
    return this.guardadas.filter((una) => !conexionId || una.conexionId === conexionId);
  }

  async guardarCredencial(conexionId: string, credencial: SecretoCifrado & { campo: string }): Promise<void> {
    this.guardadas = this.guardadas.filter((una) => una.conexionId !== conexionId || una.campo !== credencial.campo);
    this.guardadas.push({ ...credencial, conexionId, cambiadaEn: new Date(), cambiadaPor: 'dueno' });
  }

  async recifrarCredencial(leida: CredencialGuardada, nueva: SecretoCifrado): Promise<boolean> {
    const actual = this.guardadas.find((una) => una.conexionId === leida.conexionId && una.campo === leida.campo);
    if (!actual?.iv.equals(leida.iv) || actual.versionDeClave !== leida.versionDeClave) return false;
    await this.guardarCredencial(leida.conexionId, { ...nueva, campo: leida.campo });
    return true;
  }

  async borrarCredenciales(conexionId: string): Promise<void> {
    this.guardadas = this.guardadas.filter((una) => una.conexionId !== conexionId);
  }
}
