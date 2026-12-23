import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { PrecioDeLaborEnUso, PrecioDeLaborYaAnulado } from '../../../dominio/errores-de-labor.js';
import type { FormaDeLabor } from '../../../dominio/forma-de-labor.js';
import { rebajasQueDejaria } from '../../../dominio/lineas-de-precio.js';
import { anulacionQueDejaRebajas } from '../../../dominio/mensajes-de-rebaja.js';
import type { PrecioDeLaborVisibleDto, VistaDeLabores } from '../../dto/labor.dto.js';
import { bloquearFormaDePrecio } from './bloquear-forma-de-precio.js';
import { RECURSO_DE_PRECIOS, type DependenciasDePrecios } from './dependencias-de-precios.js';
import { exigirLocalidadVisible } from './exigir-localidad-visible.js';
import { precioALaVista } from './precio-a-la-vista.js';
import { preciosQueSeMiden, relatoDePrecios } from './precios-que-se-miden.js';

interface Anulacion {
  precioId: string;
  motivo: string;
}

export class AnularPrecioDeLabor {
  constructor(private readonly dependencias: DependenciasDePrecios) {}

  /**
   * Anula un precio mal puesto. Si ya pagó un día, no se anula: se abre otra vigencia. Tampoco si dejaría a otro como
   * una rebaja sin motivo.
   * @throws RecursoNoEncontrado, PrecioDeLaborYaAnulado, PrecioDeLaborEnUso o PrecioPosteriorMenor.
   */
  ejecutar(
    operador: Operador,
    { precioId, motivo }: Anulacion,
    vista: VistaDeLabores,
  ): Promise<PrecioDeLaborVisibleDto> {
    const { unidadDeTrabajo, precios, uso, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const { formaDeLaborId, localidadId } = await precios.obtener(precioId);
      await exigirLocalidadVisible(this.dependencias, localidadId, 'El precio');
      const { forma } = await bloquearFormaDePrecio(this.dependencias, formaDeLaborId);
      const anterior = await precios.obtener(precioId);
      if (anterior.estado === 'anulado') throw new PrecioDeLaborYaAnulado();
      if (await uso.precioEnUso(precioId)) throw new PrecioDeLaborEnUso();
      await this.exigirSinRebajas(operador, forma, { precioId, vista });
      await precios.anular(precioId, motivo);
      await auditoria.registrar({
        recurso: RECURSO_DE_PRECIOS,
        registroId: precioId,
        accion: 'anular',
        anterior,
        motivo,
      });
      return precioALaVista(await precios.obtener(precioId), vista);
    });
  }

  private async exigirSinRebajas(
    operador: Operador,
    forma: FormaDeLabor,
    { precioId, vista }: { precioId: string; vista: VistaDeLabores },
  ): Promise<void> {
    const hoy = await this.dependencias.reloj.hoy(operador);
    const medidos = await preciosQueSeMiden(this.dependencias, forma, hoy);
    const rebajas = rebajasQueDejaria(medidos, precioId);
    if (rebajas.length === 0) return;
    throw anulacionQueDejaRebajas(await relatoDePrecios(this.dependencias, vista), rebajas);
  }
}
