import type { DatosDeDocumentoAnuladoDeInventario } from '../../../../core/contratos/inventarios-contabilidad.contratos.js';
import { HechoIncompleto } from '../errores-de-hechos.js';
import type { EventoParaRegla, PlanDeHecho } from '../plan-de-hecho.js';
import { ORIGENES_DE_INVENTARIOS, ReglaDeInventarios } from './inventarios-comunes.js';

/** Anular un documento de Inventarios deshace sus partidas; si no tenía ninguna, el hecho queda sin partida. */
export class ReglaDeDocumentoDeInventarioAnulado extends ReglaDeInventarios<DatosDeDocumentoAnuladoDeInventario> {
  readonly nombres = ['inventarios.documento_anulado'] as const;

  protected planearDatos(
    datos: DatosDeDocumentoAnuladoDeInventario,
    { evento }: { evento: EventoParaRegla },
  ): PlanDeHecho {
    if (!datos.fecha) throw new HechoIncompleto(evento.nombre, 'fecha');
    return {
      tipo: 'cancelacion',
      cancelacion: {
        fechaDelHecho: datos.fecha,
        origen: { modulo: ORIGENES_DE_INVENTARIOS.documentos, documentoId: datos.documentoId },
        cancelacion: { forma: 'cancelar', sinVeto: true },
        motivo: `Se anuló el documento de inventario ${datos.numero}.`,
      },
    };
  }
}
