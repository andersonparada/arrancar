import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { exigirEstado } from '../../../dominio/conexion.js';
import { exigirConexion } from '../../acceso-de-la-conexion.js';
import { RECURSO_DE_CONEXIONES, type DependenciasDeConexion } from './dependencias.js';

/** El final: no vuelve y sus credenciales se borran. */
export class CerrarConexion {
  constructor(private readonly dependencias: DependenciasDeConexion) {}

  ejecutar(operador: Operador, { conexionId }: { conexionId: string }): Promise<void> {
    const { unidadDeTrabajo, repositorio, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const anterior = await exigirConexion(repositorio, conexionId);
      exigirEstado(anterior, ['borrador', 'activa', 'solo_consulta'], 'cerrar');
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
