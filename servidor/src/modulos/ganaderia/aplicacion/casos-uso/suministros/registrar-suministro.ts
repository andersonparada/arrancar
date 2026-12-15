import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { LoteCerrado } from '../../../dominio/errores-de-lotes.js';
import { SuministroInvalido } from '../../../dominio/errores-de-suministros.js';
import { exigirFechaNoFutura } from '../../../dominio/fecha-no-futura.js';
import type { PropiedadesDeLote } from '../../../dominio/lote.js';
import { exigirDatosDelSuministro } from '../../../dominio/reglas-del-suministro.js';
import { Suministro, type SuministroId } from '../../../dominio/suministro.js';
import type { SolicitudDeSuministro, SuministroDto } from '../../dto/suministro.dto.js';
import { loteExistente } from '../lotes/dependencias-de-lotes.js';
import type { DependenciasDeSuministros } from './dependencias-de-suministros.js';

export class RegistrarSuministro {
  constructor(private readonly dependencias: DependenciasDeSuministros) {}

  /**
   * Da alimento a un lote: saca el artículo de la bodega (al costo del método, por la orden de Inventarios) y deja el
   * suministro con la salida que lo descargó, todo en una transacción. Si Inventarios rechaza la salida (sin
   * existencia, mes cerrado, módulo apagado), no queda nada.
   * @throws RecursoNoEncontrado si el lote, el artículo o la bodega no existen o no se ven.
   * @throws LoteCerrado, FechaFutura o SuministroInvalido si no cumple las reglas.
   */
  ejecutar(operador: Operador, loteId: string, solicitud: SolicitudDeSuministro): Promise<SuministroDto> {
    const { unidadDeTrabajo, repositorio, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const lote = (await loteExistente(this.dependencias.lotes, loteId)).instantanea();
      await this.exigirQueElLoteRecibaEseDia(operador, lote, solicitud);
      const id = Identificador.nuevo<'Suministro'>();
      const documentoDeInventarioId = await this.descargar(operador, { id, lote, solicitud });
      const datos = { ...solicitud, id, documentoDeInventarioId };
      await repositorio.agregar(Suministro.registrar(Identificador.desde(operador.empresaId), loteId, datos));
      return consultas.obtener(id.valor);
    });
  }

  private async exigirQueElLoteRecibaEseDia(
    operador: Operador,
    lote: Readonly<PropiedadesDeLote>,
    solicitud: SolicitudDeSuministro,
  ): Promise<void> {
    if (lote.estado === 'cerrado') throw new LoteCerrado('El lote está cerrado: reábralo primero.');
    exigirDatosDelSuministro(solicitud);
    exigirFechaNoFutura(solicitud.fecha, await this.dependencias.reloj.hoy(operador), 'Fecha del suministro');
    if (solicitud.fecha < lote.fechaDeInicio)
      throw new SuministroInvalido('El suministro no puede ser anterior al inicio del lote.');
  }

  private descargar(
    operador: Operador,
    { id, lote, solicitud }: { id: SuministroId; lote: Readonly<PropiedadesDeLote>; solicitud: SolicitudDeSuministro },
  ): Promise<string> {
    const { fecha, articuloId, bodegaId, cantidad, conceptoDeGastoId, loteId } = solicitud;
    return this.dependencias.inventario.descargar(operador, {
      origenId: id.valor,
      fecha,
      articuloId,
      bodegaId,
      cantidad,
      conceptoDeGastoId,
      loteId,
      localidadId: lote.localidadId,
      observaciones: `Alimento para el lote ${lote.codigo}`,
    });
  }
}
