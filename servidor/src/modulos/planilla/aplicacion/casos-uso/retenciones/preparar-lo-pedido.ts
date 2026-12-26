import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { prepararPago, type PagoPreparado } from '../../../dominio/embargos/preparar-pago-de-retencion.js';
import type { VistaDeDescuentos } from '../../dto/descuento.dto.js';
import type { AvisoDePago } from '../../../dominio/pagos/avisos-de-pago.js';
import { avisosAlPagar, avisosDeLoLiberado } from './avisos-al-pagar.js';
import { prepararTraslados } from './preparar-traslados.js';
import type { DependenciasDeRetenciones } from './dependencias-de-retenciones.js';
import { estadoDeLasRetenciones, type LineaConEstado } from './estado-de-las-retenciones.js';
import type { SolicitudDePagoDeRetencion } from './salida-del-dinero.js';

export interface LoPedido {
  preparado: PagoPreparado;
  /** Dónde está la orden que se paga: solo pesa en un embargo. */
  ubicacion: { localidadId: string; grupoDePagoId: string };
  planillaIds: string[];
  avisos: AvisoDePago[];
}

/** @throws RecursoNoEncontrado si alguna línea pedida ya no está entre lo retenido. */
function lasElegidas(lineas: readonly LineaConEstado[], ids: readonly string[]): LineaConEstado[] {
  const porId = new Map(lineas.map((linea) => [linea.linea.lineaId, linea]));
  return ids.map((id) => {
    const linea = porId.get(id);
    if (!linea) throw new RecursoNoEncontrado('La línea retenida');
    return linea;
  });
}

async function prepararLineas(
  dependencias: DependenciasDeRetenciones,
  operador: Operador,
  { solicitud, vista }: { solicitud: SolicitudDePagoDeRetencion; vista: VistaDeDescuentos },
): Promise<LoPedido> {
  const sinDisputa = new Set(solicitud.lineaIds);
  const liberadas = new Set(solicitud.lineaIdsLiberadas);
  const lineaIds = [...new Set([...sinDisputa, ...liberadas])];
  await dependencias.pagos.bloquear({ descuentoIds: [], lineaIds });
  const estado = await estadoDeLasRetenciones(dependencias, operador, { conEmbargos: vista.verEmbargos });
  const elegidas = lasElegidas(estado.lineas, lineaIds);
  const preparado = prepararPago(
    elegidas.map(({ linea, estado: suyo, presentacion }) => ({
      ...{ linea, estado: suyo, ...presentacion },
      partes: { sinDisputa: sinDisputa.has(linea.lineaId), liberada: liberadas.has(linea.lineaId) },
    })),
    { motivo: solicitud.motivoDeSeparacion ?? null, sinExcepcion: estado.sinExcepcion },
  );
  return {
    preparado,
    ubicacion: elegidas[0]!.presentacion,
    planillaIds: [...new Set(elegidas.map(({ linea }) => linea.planillaId))],
    avisos: [...avisosDeLoLiberado(elegidas, solicitud.lineaIdsLiberadas), ...avisosAlPagar(elegidas)],
  };
}

/** Toma los candados antes de medir y arma el pago con lo que hoy se puede pagar de lo pedido. */
export function prepararLoPedido(
  dependencias: DependenciasDeRetenciones,
  operador: Operador,
  pedido: { solicitud: SolicitudDePagoDeRetencion; vista: VistaDeDescuentos },
): Promise<LoPedido> {
  return pedido.solicitud.reasignaciones?.length
    ? prepararTraslados(dependencias, operador, pedido)
    : prepararLineas(dependencias, operador, pedido);
}
