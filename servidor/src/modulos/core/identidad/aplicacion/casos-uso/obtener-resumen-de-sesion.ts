import type { ContextoEmpresa } from '../../../compartido/aplicacion/contexto-empresa.js';
import {
  contrasenaPendiente,
  type ContextoDeSesion,
  type EmpresaSesion,
  type UsuarioSesion,
} from '../../../compartido/aplicacion/contexto-de-sesion.js';
import type { ConfiguracionPublica, ValoresDeSesionDeModulos } from '../puertos/contextos-vecinos.js';
import type { EmpresasDeLaSesion } from '../puertos/empresas-de-la-sesion.js';
import type { CambiarEmpresaActiva } from './cambiar-empresa-activa.js';

interface Dependencias {
  empresas: EmpresasDeLaSesion;
  configuracion: ConfiguracionPublica;
  valoresDeModulos: ValoresDeSesionDeModulos;
  cambiarEmpresa: CambiarEmpresaActiva;
}

/** Lo que el navegador necesita para armar la aplicación. */
export interface ResumenDeSesionDto {
  usuario: Omit<UsuarioSesion, 'cuentasPorEstrenar'> & {
    /** El cambio de contraseña solo se pide en esta cuenta: en las demás puede seguir trabajando. */
    contrasenaPendienteSoloAqui?: true;
  };
  empresa: EmpresaSesion | null;
  roles: string[];
  modulosActivos: string[];
  permisos: string[];
  configuracion: Record<string, unknown>;
  empresasDisponibles: EmpresaSesion[];
}

/** Si el usuario no tiene empresa activa y solo puede entrar a una, la activa para ahorrarle el paso. */
export class ObtenerResumenDeSesion {
  constructor(private readonly dependencias: Dependencias) {}

  async ejecutar(contexto: ContextoDeSesion, direccionIp: string | null): Promise<ResumenDeSesionDto> {
    const { usuario } = contexto;
    const { empresas } = this.dependencias;
    const empresasDisponibles = usuario.esSuperacceso
      ? await empresas.todas()
      : await empresas.disponiblesPara(usuario.id);
    const [unica] = empresasDisponibles.length === 1 ? empresasDisponibles : [];
    const final =
      !contexto.empresa && unica && !usuario.esSuperacceso
        ? await this.dependencias.cambiarEmpresa.ejecutar(contexto, { empresaId: unica.id, direccionIp })
        : contexto;
    return {
      usuario: usuarioDelResumen(final),
      empresa: final.empresa,
      roles: [...final.roles],
      modulosActivos: [...final.modulosActivos],
      permisos: [...final.permisos],
      configuracion: await this.configuracionPublica(final),
      empresasDisponibles,
    };
  }

  /** Los valores públicos de configuración y, encima, los de solo lectura que suman los módulos activos. */
  private async configuracionPublica(contexto: ContextoDeSesion): Promise<Record<string, unknown>> {
    const { empresa, modulosActivos } = contexto;
    if (!empresa) return {};
    const destino = { cuentaId: empresa.cuentaId, empresaId: empresa.id };
    const publicos = await this.dependencias.configuracion.valoresPublicos({ destino, modulosActivos });
    const deModulos = await this.dependencias.valoresDeModulos.valores(
      contextoDeEmpresa(contexto, empresa),
      modulosActivos,
    );
    return { ...publicos, ...deModulos };
  }
}

function usuarioDelResumen(contexto: ContextoDeSesion): ResumenDeSesionDto['usuario'] {
  const { cuentasPorEstrenar: _cuentas, ...usuario } = contexto.usuario;
  if (usuario.debeCambiarContrasena || !contrasenaPendiente(contexto)) return usuario;
  return { ...usuario, debeCambiarContrasena: true, contrasenaPendienteSoloAqui: true };
}

function contextoDeEmpresa(
  { usuario, recursosAlcanceTotal }: ContextoDeSesion,
  empresa: EmpresaSesion,
): ContextoEmpresa {
  return { empresaId: empresa.id, cuentaId: empresa.cuentaId, usuarioId: usuario.id, recursosAlcanceTotal };
}
