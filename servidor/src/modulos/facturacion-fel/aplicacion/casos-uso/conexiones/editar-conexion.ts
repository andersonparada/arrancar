import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { exigirEstado } from '../../../dominio/conexion.js';
import { exigirConexion } from '../../acceso-de-la-conexion.js';
import { RECURSO_DE_CONEXIONES, type DependenciasDeConexion } from './dependencias.js';

export interface EdicionDeConexion {
  conexionId: string;
  nombre: string;
  fechaDelContrato?: string | null;
}

export class EditarConexion {
  constructor(private readonly dependencias: DependenciasDeConexion) {}

  ejecutar(operador: Operador, { conexionId, nombre, fechaDelContrato = null }: EdicionDeConexion): Promise<void> {
    const { unidadDeTrabajo, repositorio, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const anterior = await exigirConexion(repositorio, conexionId);
      exigirEstado(anterior, ['borrador', 'activa', 'solo_consulta'], 'editar');
      await repositorio.cambiar(conexionId, { nombre, fechaDelContrato });
      await auditoria.registrar({
        recurso: RECURSO_DE_CONEXIONES,
        registroId: conexionId,
        accion: 'configurar',
        anterior,
      });
    });
  }
}
