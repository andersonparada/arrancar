import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { ConexionNoDisponible, exigirCertificadorDeLaEmpresa, type UsoDeConexion } from '../../../dominio/conexion.js';
import type { RepositorioDelEmisor } from '../../puertos/repositorio-del-emisor.js';
import type { CertificadoresDisponibles } from '../../puertos/servicios-de-conexion.js';
import { SIN_DATOS_DEL_EMISOR } from '../emisor/obtener-datos-del-emisor.js';
import { RECURSO_DE_CONEXIONES, type DependenciasDeConexion } from './dependencias.js';
import { conexionDto, type ConexionDto } from './listar-conexiones.js';

export interface SolicitudDeConexion {
  nombre: string;
  certificador: string;
  uso: UsoDeConexion;
  fechaDelContrato?: string | null;
}

type Dependencias = DependenciasDeConexion & {
  emisor: RepositorioDelEmisor;
  certificadores: CertificadoresDisponibles;
};

export class CrearConexion {
  constructor(private readonly dependencias: Dependencias) {}

  /** @throws ConexionNoDisponible si el certificador no está habilitado o no corresponde a la empresa. */
  async ejecutar(operador: Operador, solicitud: SolicitudDeConexion): Promise<ConexionDto> {
    const { unidadDeTrabajo, repositorio, certificadores, auditoria } = this.dependencias;
    const habilitados = await certificadores.habilitados(operador);
    const certificador = habilitados.find((uno) => uno.clave === solicitud.certificador);
    if (!certificador) throw new ConexionNoDisponible('Ese certificador no está disponible en esta instalación.');
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const esDePractica = await this.marcaDePractica();
      exigirCertificadorDeLaEmpresa(solicitud.certificador, esDePractica);
      const fechaDelContrato = solicitud.fechaDelContrato ?? null;
      const conexion = await repositorio.crear({ ...solicitud, fechaDelContrato, esDePractica });
      await auditoria.registrar({
        recurso: RECURSO_DE_CONEXIONES,
        registroId: conexion.id,
        accion: 'crear',
        anterior: conexion,
      });
      return conexionDto(conexion, certificador, []);
    });
  }

  /** La conexión apunta a los datos del emisor: si no existen, se crean. */
  private async marcaDePractica(): Promise<boolean> {
    const { emisor } = this.dependencias;
    const datos = await emisor.obtener();
    if (!datos) await emisor.guardar(SIN_DATOS_DEL_EMISOR);
    return datos?.esDePractica ?? false;
  }
}
