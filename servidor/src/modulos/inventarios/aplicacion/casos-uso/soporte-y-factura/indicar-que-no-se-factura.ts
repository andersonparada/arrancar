import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { exigirOtraPersona, motivoConLoDelDueno } from '../../../dominio/ajuste.js';
import {
  costoPorFacturarDe,
  razonParaNoFacturar,
  type RazonSinFactura,
} from '../../../dominio/factura-del-faltante.js';
import { textoObligatorio } from '../../../dominio/plan-de-documento.js';
import type { AjusteDto } from '../../dto/ajuste.dto.js';
import type { VistaDelKardex } from '../../dto/documento.dto.js';
import type { SolicitudDeSinFactura } from '../../dto/soporte-y-factura.dto.js';
import { FacturaNoAplica, SinFacturaDeLoPropio, SinFacturaNoAdmitida } from '../../errores-de-soporte-y-factura.js';
import type { AjusteGuardado } from '../../puertos/repositorio-de-ajustes.js';
import { SIN_RESPUESTA, type CostoDeFaltante, type LineaConFactura } from '../../puertos/soporte-y-factura.js';
import { sobreLoPropio } from '../ajustes/sobre-lo-propio.js';
import { auditarLineas, respuestaDelAjuste, tomarMarcadas } from './apoyo.js';
import type { DependenciasDeSoporteYFactura } from './dependencias.js';

interface LineaRespondida {
  linea: LineaConFactura;
  razon: RazonSinFactura;
}

/**
 * Una persona indica que unos faltantes marcados no se facturan, con motivo (§INV-SF H). El servidor decide en qué se
 * apoya cada línea; si no hay en qué, no se admite ninguna.
 */
export class IndicarQueNoSeFactura {
  constructor(private readonly dependencias: DependenciasDeSoporteYFactura) {}

  /** @throws RecursoNoEncontrado, FacturaNoAplica, SinFacturaDeLoPropio, SinFacturaNoAdmitida, DocumentoInvalido. */
  async ejecutar(operador: Operador, pedido: SolicitudDeSinFactura, vista: VistaDelKardex): Promise<AjusteDto> {
    const motivo = textoObligatorio(pedido.motivo, 'Motivo', 300);
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const { ajuste, marcadas } = await tomarMarcadas(this.dependencias, pedido);
      const porElDueno = await this.exigirOtra(operador, ajuste);
      const respondidas = await this.razones(ajuste, marcadas, vista);
      const nuevas = await this.lasQueCambian(ajuste.id, respondidas, motivo);
      const cambio = { ajusteId: ajuste.id, nuevas, motivo, porElDueno };
      if (nuevas.length > 0) await this.responder(operador, cambio);
      return respuestaDelAjuste(this.dependencias, { ajusteId: ajuste.id, vista });
    });
  }

  private async exigirOtra(operador: Operador, { creadoPor }: AjusteGuardado): Promise<boolean> {
    const { permitido, porElDueno } = await sobreLoPropio(this.dependencias.politica, operador, creadoPor);
    exigirOtraPersona({ creadoPor, aprobador: operador.usuarioId, permitido }, () => new SinFacturaDeLoPropio());
    return porElDueno;
  }

  /** Sin mirar el costo primero; el candado de los artículos va antes de leer cuánto queda por facturar. */
  private async razones(
    ajuste: AjusteGuardado,
    marcadas: readonly LineaConFactura[],
    vista: VistaDelKardex,
  ): Promise<LineaRespondida[]> {
    const { fiscal, almacen, soporteYFactura } = this.dependencias;
    const regimenDeIva = await fiscal.regimenDeIvaEn(ajuste.fecha);
    const razonDe = (linea: LineaConFactura, sinCostoComprobado: boolean) =>
      razonParaNoFacturar({
        regimenDeIva,
        causa: linea.causa,
        conSoporte: linea.conSoporte === true,
        sinCostoComprobado,
      });
    const porElCosto = marcadas.filter((linea) => razonDe(linea, false) === null);
    if (porElCosto.length > 0) await almacen.bloquear(porElCosto.map((linea) => linea.articuloId));
    const costos = await soporteYFactura.costosDeFaltantes(marcadas.map(({ id }) => id));
    if (marcadas.some(({ id }) => costos.get(id)?.corregidoPorCompleto)) throw new FacturaNoAplica();
    const sinCosto = (costo?: CostoDeFaltante) => vista.verCostos && !!costo && costoPorFacturarDe(costo) === 0n;
    const razones = marcadas.map((linea) => ({ linea, razon: razonDe(linea, sinCosto(costos.get(linea.id))) }));
    const rechazadas = razones.filter(({ razon }) => razon === null).map(({ linea }) => linea.id);
    if (rechazadas.length > 0) throw new SinFacturaNoAdmitida(rechazadas);
    return razones as LineaRespondida[];
  }

  private async lasQueCambian(ajusteId: string, respondidas: LineaRespondida[], motivo: string) {
    const ajuste = await this.dependencias.consultasDeAjustes.obtener(ajusteId);
    const motivoDe = (id: string) => ajuste.lineas.find((linea) => linea.id === id)!.factura.motivo;
    return respondidas.filter(
      ({ linea, razon }) =>
        linea.resolucion !== 'no_se_factura' || linea.sinFacturaPor !== razon || motivoDe(linea.id) !== motivo,
    );
  }

  private async responder(
    operador: Operador,
    datos: { ajusteId: string; nuevas: LineaRespondida[]; motivo: string; porElDueno: boolean },
  ): Promise<void> {
    const { ajusteId, nuevas, motivo, porElDueno } = datos;
    const { consultasDeAjustes, soporteYFactura } = this.dependencias;
    const antes = await consultasDeAjustes.obtener(ajusteId);
    const comun = { motivoSinFactura: motivo, facturaResueltaEn: new Date(), facturaResueltaPor: operador.usuarioId };
    for (const { linea, razon } of nuevas) {
      const respuesta = {
        ...SIN_RESPUESTA,
        ...comun,
        facturaResolucion: 'no_se_factura' as const,
        sinFacturaPor: razon,
      };
      await soporteYFactura.responderFactura({ ajusteId, lineaIds: [linea.id] }, respuesta);
    }
    const lineaIds = nuevas.map(({ linea }) => linea.id);
    const cambio = { ajusteId, antes, lineaIds, motivo: motivoConLoDelDueno(motivo, porElDueno) };
    await auditarLineas(this.dependencias, { ...cambio, accion: 'corregir', operacion: 'sin_factura' });
  }
}
