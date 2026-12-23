import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { DocumentoInvalido } from '../../../dominio/errores-de-kardex.js';
import { textoObligatorio } from '../../../dominio/plan-de-documento.js';
import { felValida, type FelDeSalidaEspecial } from '../../../dominio/salida-especial.js';
import type { AjusteDto } from '../../dto/ajuste.dto.js';
import type { VistaDelKardex } from '../../dto/documento.dto.js';
import type { SolicitudDeFactura } from '../../dto/soporte-y-factura.dto.js';
import { SIN_RESPUESTA, type LineaConFactura, type RespuestaDeFactura } from '../../puertos/soporte-y-factura.js';
import { auditarLineas, respuestaDelAjuste, tomarMarcadas } from './apoyo.js';
import type { DependenciasDeSoporteYFactura } from './dependencias.js';

/** `felValida` no se queja de una serie sola: se revisa antes para no borrar la respuesta por un descuido. */
function facturaEscrita({ serieFel, numeroFel, autorizacionFel }: SolicitudDeFactura): FelDeSalidaEspecial | null {
  if (serieFel?.trim() && !numeroFel?.trim()) {
    throw new DocumentoInvalido('La serie va con el número de la factura.');
  }
  return felValida(serieFel, numeroFel, autorizacionFel);
}

const cambia = (linea: LineaConFactura, fel: FelDeSalidaEspecial | null): boolean =>
  fel === null
    ? linea.resolucion !== null
    : linea.resolucion !== 'facturado' ||
      linea.serieFel !== fel.serieFel ||
      linea.numeroFel !== fel.numeroFel ||
      linea.autorizacionFel !== fel.autorizacionFel;

/**
 * Anota la factura que se emitió afuera por unos faltantes marcados (§INV-SF H). No mueve existencias ni hace partidas,
 * así que se permite con el mes cerrado; una respuesta reemplaza a la otra.
 */
export class AnotarFacturaDeFaltantes {
  constructor(private readonly dependencias: DependenciasDeSoporteYFactura) {}

  /** @throws RecursoNoEncontrado, FacturaNoAplica, DocumentoInvalido (factura incompleta o falta el motivo). */
  async ejecutar(operador: Operador, pedido: SolicitudDeFactura, vista: VistaDelKardex): Promise<AjusteDto> {
    const fel = facturaEscrita(pedido);
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const { ajuste, marcadas } = await tomarMarcadas(this.dependencias, pedido);
      const cambiadas = marcadas.filter((linea) => cambia(linea, fel));
      if (cambiadas.length > 0) await this.responder(operador, { pedido, fel, cambiadas });
      return respuestaDelAjuste(this.dependencias, { ajusteId: ajuste.id, vista });
    });
  }

  private async responder(
    operador: Operador,
    datos: { pedido: SolicitudDeFactura; fel: FelDeSalidaEspecial | null; cambiadas: LineaConFactura[] },
  ): Promise<void> {
    const { pedido, fel, cambiadas } = datos;
    const { ajusteId } = pedido;
    // Solo las que cambian: las que ya decían lo mismo conservan quién las respondió y cuándo.
    const lineaIds = cambiadas.map(({ id }) => id);
    const habiaRespuesta = cambiadas.some((linea) => linea.resolucion !== null);
    const motivo = habiaRespuesta ? textoObligatorio(pedido.motivo, 'Motivo', 300) : undefined;
    const antes = await this.dependencias.consultasDeAjustes.obtener(ajusteId);
    await this.dependencias.soporteYFactura.responderFactura({ ajusteId, lineaIds }, this.respuesta(operador, fel));
    const cambio = { ajusteId, antes, lineaIds, motivo };
    await auditarLineas(this.dependencias, { ...cambio, accion: 'corregir', operacion: 'factura' });
  }

  private respuesta(operador: Operador, fel: FelDeSalidaEspecial | null): RespuestaDeFactura {
    if (!fel) return SIN_RESPUESTA;
    const quien = { facturaResueltaEn: new Date(), facturaResueltaPor: operador.usuarioId };
    return { ...SIN_RESPUESTA, ...fel, ...quien, facturaResolucion: 'facturado' };
  }
}
