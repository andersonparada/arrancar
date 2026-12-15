import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { DescuentoProgramado } from '../../../dominio/descuento-programado.js';
import { DescuentoConAplicaciones, DescuentoInvalido } from '../../../dominio/errores-de-descuento.js';
import {
  proyectarDescuento,
  type DescuentoDto,
  type SolicitudDeDescuento,
  type VistaDeDescuentos,
} from '../../dto/descuento.dto.js';
import {
  conceptoDelDescuento,
  datosDeDescuento,
  descuentoExistente,
  esEmbargo,
  exigirPermisosDeEscritura,
  RECURSO_DE_DESCUENTOS,
  type DependenciasDeDescuentos,
} from './dependencias-de-descuentos.js';

export class EditarDescuento {
  constructor(private readonly dependencias: DependenciasDeDescuentos) {}

  /**
   * Corrige lo escrito de un descuento vigente que ninguna planilla aprobada aplicó. La persona y la clase no cambian:
   * se anula y se crea otro. Queda en la auditoría como estaba.
   * @throws MontosSinPermiso, EmbargosSinPermiso, DescuentoConAplicaciones, DescuentoInvalido, DescuentoNoVigente,
   *   RecursoNoEncontrado, ConceptoNoSirveParaElDescuento o DescuentoSinAutorizacion.
   */
  ejecutar(
    operador: Operador,
    datos: { descuentoId: string; solicitud: SolicitudDeDescuento; vista: VistaDeDescuentos },
  ): Promise<DescuentoDto> {
    const { descuentoId, solicitud, vista } = datos;
    exigirPermisosDeEscritura(vista, esEmbargo(solicitud.clase));
    const { unidadDeTrabajo, descuentos, consultas, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const descuento = await descuentoExistente(descuentos, descuentoId);
      await this.exigirEditable(descuento, solicitud);
      const antes = await consultas.obtener(descuentoId);
      descuento.corregir(datosDeDescuento(solicitud, await conceptoDelDescuento(consultas, solicitud)));
      await descuentos.guardar(descuento);
      await auditoria.registrar({
        recurso: RECURSO_DE_DESCUENTOS,
        registroId: descuentoId,
        accion: 'corregir',
        anterior: antes,
      });
      return proyectarDescuento(await consultas.obtener(descuentoId), vista);
    });
  }

  /** La persona y la clase no cambian, ninguna planilla aprobada lo aplicó y el beneficiario existe. */
  private async exigirEditable(descuento: DescuentoProgramado, solicitud: SolicitudDeDescuento): Promise<void> {
    const { consultas } = this.dependencias;
    const { id, trabajadorId, clase } = descuento.instantanea();
    if (trabajadorId !== solicitud.trabajadorId || clase !== solicitud.clase) {
      throw new DescuentoInvalido('No se cambia la persona ni la clase: anule el descuento y cree otro.');
    }
    if (await consultas.tieneAplicaciones(id.valor)) throw new DescuentoConAplicaciones();
    if (solicitud.beneficiarioTerceroId && !(await consultas.terceroExiste(solicitud.beneficiarioTerceroId))) {
      throw new RecursoNoEncontrado('El beneficiario');
    }
  }
}
