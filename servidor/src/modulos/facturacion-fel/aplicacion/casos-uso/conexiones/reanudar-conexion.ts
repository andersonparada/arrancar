import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { ConexionNoDisponible, exigirEstado } from '../../../dominio/conexion.js';
import { exigirConexion } from '../../acceso-de-la-conexion.js';
import type { DespertadorDelEnvio } from '../../puertos/despertador-del-envio.js';
import { RECURSO_DE_CONEXIONES, type DependenciasDeConexion } from './dependencias.js';

/**
 * Vuelve a dejar salir lo de una conexión detenida (copia restaurada, NIT cambiado, credencial). Si la causa sigue, el
 * motor la detiene otra vez antes de enviar.
 */
export class ReanudarConexion {
  constructor(private readonly dependencias: DependenciasDeConexion & { despertador?: DespertadorDelEnvio }) {}

  ejecutar(operador: Operador, { conexionId, motivo }: { conexionId: string; motivo: string }): Promise<void> {
    const { unidadDeTrabajo, repositorio, auditoria, despertador } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const anterior = await exigirConexion(repositorio, conexionId);
      exigirEstado(anterior, ['borrador', 'activa', 'solo_consulta'], 'reanudar');
      if (!anterior.detenidaEn) throw new ConexionNoDisponible('Esa conexión no está detenida.');
      await repositorio.cambiar(conexionId, { detenidaEn: null, motivoDeDetencion: null });
      await auditoria.registrar({
        recurso: RECURSO_DE_CONEXIONES,
        registroId: conexionId,
        accion: 'reactivar',
        anterior,
        motivo,
      });
      despertador?.despertar();
    });
  }
}
