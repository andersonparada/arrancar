import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { InformeInvalido } from '../../../dominio/embargos/errores-de-informe.js';
import { informeValido, type DatosDeInforme } from '../../../dominio/embargos/informe.js';
import type { VistaDeDescuentos } from '../../dto/descuento.dto.js';
import type { InformeDto } from '../../dto/informe.dto.js';
import type { InformeAlJuzgado } from '../../puertos/puertos-de-informes.js';
import { RECURSO_DE_DESCUENTOS } from '../descuentos/dependencias-de-descuentos.js';
import { ubicacionDeLaOrden } from '../embargos/dependencias-de-embargos.js';
import { aInformeDto, exigirVerEmbargos, type DependenciasDeInformes } from './dependencias-de-informes.js';

type Datos = { descuentoId: string; solicitud: DatosDeInforme; vista: VistaDeDescuentos };

export class RegistrarInforme {
  constructor(private readonly dependencias: DependenciasDeInformes) {}

  /**
   * Deja constancia de lo que se informó al juzgado de una orden. No cambia la orden ni suelta dinero.
   * @throws EmbargosSinPermiso, RecursoNoEncontrado o InformeInvalido.
   */
  ejecutar(operador: Operador, { descuentoId, solicitud, vista }: Datos): Promise<InformeDto> {
    exigirVerEmbargos(vista);
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const { descuentos, informes, auditoria, reloj } = this.dependencias;
      const ubicacion = await ubicacionDeLaOrden(descuentos, descuentoId);
      const datos = informeValido(solicitud, await reloj.hoy(operador));
      await this.exigirPlanillaDeLaOrden(descuentoId, datos.planillaId);
      const informe: InformeAlJuzgado = {
        ...datos,
        id: Identificador.nuevo().valor,
        descuentoId,
        estado: 'vigente',
        fechaDeAnulacion: null,
        motivoDeAnulacion: null,
      };
      await informes.agregar(informe, ubicacion);
      await auditoria.registrar({
        recurso: RECURSO_DE_DESCUENTOS,
        registroId: descuentoId,
        accion: 'crear',
        anterior: { informe },
      });
      return aInformeDto(informe);
    });
  }

  private async exigirPlanillaDeLaOrden(descuentoId: string, planillaId: string | null): Promise<void> {
    if (planillaId === null) return;
    if (await this.dependencias.informes.estaEnLaPlanilla(descuentoId, planillaId)) return;
    throw new InformeInvalido('Esa planilla aprobada no lleva esta orden.');
  }
}
