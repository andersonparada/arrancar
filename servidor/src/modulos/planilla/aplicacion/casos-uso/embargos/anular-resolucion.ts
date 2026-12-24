import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { ResolucionInvalida } from '../../../dominio/embargos/errores-de-embargo.js';
import { motivoValido } from '../../../dominio/motivos-de-planilla.js';
import type { VistaDeDescuentos } from '../../dto/descuento.dto.js';
import { RECURSO_DE_DESCUENTOS } from '../descuentos/dependencias-de-descuentos.js';
import { exigirPermisosDeEmbargos, type DependenciasDeEmbargos } from './dependencias-de-embargos.js';

type Datos = { resolucionId: string; motivo: string; vista: VistaDeDescuentos };

export class AnularResolucion {
  constructor(private readonly dependencias: DependenciasDeEmbargos) {}

  /** El candado de sus órdenes, que no cambian, y después la resolución. */
  private async bloquear(resolucionId: string) {
    const { resoluciones, solicitudes } = this.dependencias;
    const leida = await resoluciones.obtener(resolucionId);
    if (!leida) throw new RecursoNoEncontrado('La resolución');
    await solicitudes.reglas.bloquear(leida.descuentoId, ...leida.otrasOrdenes.map((otra) => otra.descuentoId));
    const antes = await resoluciones.bloquear(resolucionId);
    if (!antes || antes.anulada) throw new RecursoNoEncontrado('La resolución');
    return antes;
  }

  /**
   * Anula una resolución registrada por error. La base no deja si una autorización la usa, y una orden de no pagar la
   * anula otra persona. Queda en la auditoría como estaba.
   * @throws EmbargosSinPermiso, MontosSinPermiso, ResolucionInvalida, RecursoNoEncontrado o CambioProtegido.
   */
  ejecutar(operador: Operador, datos: Datos): Promise<void> {
    exigirPermisosDeEmbargos(datos.vista);
    const motivo = motivoValido(datos.motivo);
    if (motivo === null) throw new ResolucionInvalida('Escriba el motivo (de 10 a 300 caracteres).');
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const { resoluciones, auditoria } = this.dependencias;
      const antes = await this.bloquear(datos.resolucionId);
      await resoluciones.anular(antes.id, motivo);
      await auditoria.registrar({
        recurso: RECURSO_DE_DESCUENTOS,
        registroId: antes.descuentoId,
        accion: 'anular',
        anterior: { resolucion: antes },
        motivo,
      });
    });
  }
}
