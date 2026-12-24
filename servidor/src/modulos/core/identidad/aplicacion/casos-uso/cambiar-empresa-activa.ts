import type { ContextoDeSesion } from '../../../compartido/aplicacion/contexto-de-sesion.js';
import { RecursoNoEncontrado } from '../../../compartido/aplicacion/errores.js';
import type { BitacoraDeSoporte } from '../puertos/contextos-vecinos.js';
import type { EmpresasDeLaSesion } from '../puertos/empresas-de-la-sesion.js';
import type { RepositorioSesiones } from '../puertos/repositorio-sesiones.js';
import type { ResolutorDeAcceso } from '../resolutor-de-acceso.js';

interface Dependencias {
  sesiones: RepositorioSesiones;
  empresas: EmpresasDeLaSesion;
  resolutor: ResolutorDeAcceso;
  bitacora: BitacoraDeSoporte;
}

export interface EmpresaElegida {
  empresaId: string;
  direccionIp: string | null;
}

/** Cambia la empresa con la que trabaja la sesión. */
export class CambiarEmpresaActiva {
  constructor(private readonly dependencias: Dependencias) {}

  /** @throws RecursoNoEncontrado si la empresa no existe o el usuario no tiene acceso. */
  async ejecutar(contexto: ContextoDeSesion, { empresaId, direccionIp }: EmpresaElegida): Promise<ContextoDeSesion> {
    const acceso = await this.dependencias.resolutor.resolver(contexto.usuario, empresaId);
    if (!acceso) throw new RecursoNoEncontrado('La empresa');
    // Primero se anota: si la bitácora falla, soporte no queda dentro de una empresa sin rastro.
    await this.anotarSiEsSoporte(contexto, { empresaId, direccionIp });
    await this.dependencias.sesiones.fijarEmpresaActiva(contexto.sesionId, empresaId);
    return { ...contexto, ...acceso };
  }

  /** Cada entrada de soporte a una empresa queda en la bitácora, aunque sea miembro de ella (SOP-1b). */
  private async anotarSiEsSoporte({ usuario }: ContextoDeSesion, eleccion: EmpresaElegida): Promise<void> {
    if (!usuario.esSuperacceso) return;
    await this.dependencias.bitacora.registrarEntrada({ usuarioId: usuario.id, ...eleccion });
  }
}
