import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { PrecioDeLaborEnUso, PrecioDeLaborYaAnulado } from '../../../dominio/errores-de-labor.js';
import type { PrecioDeLaborDto } from '../../dto/labor.dto.js';
import { RECURSO_DE_PRECIOS, type DependenciasDePrecios } from './dependencias-de-precios.js';
import { exigirLocalidadVisible } from './exigir-localidad-visible.js';

export class AnularPrecioDeLabor {
  constructor(private readonly dependencias: DependenciasDePrecios) {}

  /**
   * Anula un precio mal puesto. Si ya pagó un día, no se anula: se abre otra vigencia.
   * @throws RecursoNoEncontrado, PrecioDeLaborYaAnulado o PrecioDeLaborEnUso.
   */
  ejecutar(operador: Operador, precioId: string, motivo: string): Promise<PrecioDeLaborDto> {
    const { unidadDeTrabajo, labores, precios, uso, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const { formaDeLaborId, localidadId } = await precios.obtener(precioId);
      await exigirLocalidadVisible(this.dependencias, localidadId, 'El precio');
      await labores.bloquearForma(Identificador.desde(formaDeLaborId));
      const anterior = await precios.obtener(precioId);
      if (anterior.estado === 'anulado') throw new PrecioDeLaborYaAnulado();
      if (await uso.precioEnUso(precioId)) throw new PrecioDeLaborEnUso();
      await precios.anular(precioId, motivo);
      await auditoria.registrar({
        recurso: RECURSO_DE_PRECIOS,
        registroId: precioId,
        accion: 'anular',
        anterior,
        motivo,
      });
      return precios.obtener(precioId);
    });
  }
}
