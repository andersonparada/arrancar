import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { SoloSeEliminaLaUltima } from '../../../dominio/errores.js';
import {
  documentoDeLaConciliacion,
  conciliacionBloqueada,
  RECURSO_DE_ESTADOS_DE_CUENTA,
  type DependenciasDeConciliaciones,
} from './dependencias-de-conciliaciones.js';

interface SolicitudDeEliminacion {
  conciliacionId: string;
  motivo: string;
}

/**
 * Elimina la última conciliación de su cuenta (en cualquier estado, incluso
 * autorizada) y suelta sus movimientos, así se reabre el mes; queda en la
 * auditoría con el motivo (con la huella del estado de cuenta, cuyo archivo se borra).
 */
export class EliminarConciliacion {
  constructor(private readonly dependencias: DependenciasDeConciliaciones) {}

  /** @throws SoloSeEliminaLaUltima si no es la más reciente de su cuenta. */
  ejecutar(operador: Operador, { conciliacionId, motivo }: SolicitudDeEliminacion): Promise<void> {
    const { unidadDeTrabajo, repositorio, auditoria, documentos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const conciliacion = await conciliacionBloqueada(repositorio, conciliacionId);
      const { cuentaBancariaId, estadoDeCuentaArchivoId } = conciliacion.instantanea();
      const ultima = await repositorio.ultimaDeLaCuenta(cuentaBancariaId);
      if (ultima?.id !== conciliacionId) throw new SoloSeEliminaLaUltima();

      const anterior = await documentoDeLaConciliacion(operador, this.dependencias, conciliacionId);
      await repositorio.guardarMarcas(conciliacionId, [], []);
      await repositorio.eliminar(conciliacion.id);
      if (estadoDeCuentaArchivoId) await documentos.eliminar(estadoDeCuentaArchivoId, RECURSO_DE_ESTADOS_DE_CUENTA);
      await auditoria.registrar({
        recurso: 'bancos.conciliaciones',
        registroId: conciliacionId,
        accion: 'eliminar',
        anterior,
        motivo,
      });
    });
  }
}
