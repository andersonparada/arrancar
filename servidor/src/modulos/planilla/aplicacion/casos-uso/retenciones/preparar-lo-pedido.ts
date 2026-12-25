import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { prepararPago, type PagoPreparado } from '../../../dominio/embargos/preparar-pago-de-retencion.js';
import type { VistaDeDescuentos } from '../../dto/descuento.dto.js';
import type { DependenciasDeRetenciones } from './dependencias-de-retenciones.js';
import { estadoDeLasRetenciones, type LineaConEstado } from './estado-de-las-retenciones.js';
import type { SolicitudDePagoDeRetencion } from './salida-del-dinero.js';

export interface LoPedido {
  elegidas: LineaConEstado[];
  preparado: PagoPreparado;
}

/** Toma los candados antes de medir y arma el pago con lo que hoy se puede pagar de cada parte pedida. */
export async function prepararLoPedido(
  dependencias: DependenciasDeRetenciones,
  operador: Operador,
  { solicitud, vista }: { solicitud: SolicitudDePagoDeRetencion; vista: VistaDeDescuentos },
): Promise<LoPedido> {
  const sinDisputa = new Set(solicitud.lineaIds);
  const liberadas = new Set(solicitud.lineaIdsLiberadas);
  const lineaIds = [...new Set([...sinDisputa, ...liberadas])];
  await dependencias.pagos.bloquear({ descuentoIds: [], lineaIds });
  const estado = await estadoDeLasRetenciones(dependencias, operador, { conEmbargos: vista.verEmbargos });
  const porId = new Map(estado.lineas.map((linea) => [linea.linea.lineaId, linea]));
  const elegidas = lineaIds.map((id): LineaConEstado => {
    const linea = porId.get(id);
    if (!linea) throw new RecursoNoEncontrado('La línea retenida');
    return linea;
  });
  const preparado = prepararPago(
    elegidas.map(({ linea, estado: suyo, presentacion }) => ({
      ...{ linea, estado: suyo, ...presentacion },
      partes: { sinDisputa: sinDisputa.has(linea.lineaId), liberada: liberadas.has(linea.lineaId) },
    })),
    { motivo: solicitud.motivoDeSeparacion ?? null, sinExcepcion: estado.sinExcepcion },
  );
  return { elegidas, preparado };
}
