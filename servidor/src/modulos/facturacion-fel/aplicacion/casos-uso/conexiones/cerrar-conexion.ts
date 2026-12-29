import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { ConexionConSolicitudesSinResolver, exigirEstado } from '../../../dominio/conexion.js';
import { exigirConexion } from '../../acceso-de-la-conexion.js';
import type { RepositorioDeSolicitudes } from '../../puertos/repositorio-de-solicitudes.js';
import { RECURSO_DE_CONEXIONES, type DependenciasDeConexion } from './dependencias.js';

/** El final: no vuelve y sus credenciales se borran. */
export class CerrarConexion {
  constructor(
    private readonly dependencias: DependenciasDeConexion & {
      solicitudes: Pick<RepositorioDeSolicitudes, 'contarSinResolver'>;
    },
  ) {}

  ejecutar(operador: Operador, { conexionId }: { conexionId: string }): Promise<void> {
    const { unidadDeTrabajo, repositorio, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const anterior = await exigirConexion(repositorio, conexionId);
      exigirEstado(anterior, ['borrador', 'activa', 'solo_consulta'], 'cerrar');
      // Sin credenciales, lo que quedó a medias ya no se podría consultar.
      if ((await this.dependencias.solicitudes.contarSinResolver(conexionId)) > 0) {
        throw new ConexionConSolicitudesSinResolver();
      }
      const campos = (await repositorio.credenciales(conexionId)).map((una) => una.campo);
      await repositorio.borrarCredenciales(conexionId);
      await repositorio.cambiar(conexionId, { estado: 'cerrada' });
      await auditoria.registrar({
        recurso: RECURSO_DE_CONEXIONES,
        registroId: conexionId,
        accion: 'cerrar',
        anterior: { ...anterior, credencialesBorradas: campos },
      });
    });
  }
}
