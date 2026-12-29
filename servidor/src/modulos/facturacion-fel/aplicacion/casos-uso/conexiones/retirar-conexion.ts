import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { exigirEstado } from '../../../dominio/conexion.js';
import { exigirConexion } from '../../acceso-de-la-conexion.js';
import { RECURSO_DE_CONEXIONES, type DependenciasDeConexion } from './dependencias.js';

/** La deja solo para consultar lo que ya certificó. */
export class RetirarConexion {
  constructor(private readonly dependencias: DependenciasDeConexion) {}

  ejecutar(operador: Operador, { conexionId }: { conexionId: string }): Promise<void> {
    const { unidadDeTrabajo, repositorio, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const anterior = await exigirConexion(repositorio, conexionId);
      exigirEstado(anterior, ['activa'], 'retirar');
      await repositorio.cambiar(conexionId, { estado: 'solo_consulta' });
      await auditoria.registrar({
        recurso: RECURSO_DE_CONEXIONES,
        registroId: conexionId,
        accion: 'inactivar',
        anterior,
      });
    });
  }
}
