import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { LigaPreparada, VentasPorLigar } from '../../../../core/contratos/cuentas-por-cobrar-ligas.contratos.js';
import type { DocumentoDeVenta } from '../../../dominio/documento-de-venta.js';
import {
  avisosDeLaLiga,
  esFacturaDeVenta,
  exigirMesDelImpuesto,
  LigaNoValida,
  mesPropuesto,
} from '../../../dominio/liga-con-ventas.js';
import { primerDiaDelMes } from '../../../dominio/fechas-del-libro.js';
import { CambioDeRegimenEntreMeses } from '../../../dominio/errores-de-una-venta.js';
import type { SolicitudDeDocumentoDeVenta } from '../../dto/solicitud-de-documento.js';
import type { HistorialFiscalParaVentas, RepositorioDeDocumentosDeVenta } from '../../puertos/puertos-de-documentos.js';
import type { VentasAnotadas } from '../../puertos/puertos-de-ligas.js';
import { FacturaDeVentaAnotada } from './factura-de-venta-anotada.js';

export interface DependenciasDeLaLiga {
  ventasAnotadas: VentasAnotadas;
  historial: HistorialFiscalParaVentas;
  repositorio: Pick<RepositorioDeDocumentosDeVenta, 'buscar'>;
  auditoria: Auditoria;
}

/** Lo que el registro lleva consigo cuando la factura cubre ventas anotadas, o cuando se dijo que es otra venta. */
export interface LigaDeUnRegistro {
  /** La solicitud con el destino y el mes que imponen las ventas. */
  solicitud: SolicitudDeDocumentoDeVenta;
  preparada: LigaPreparada | null;
}

/** Lo que quien contestó «es otra venta» tenía a la vista; nulo si no se había encontrado nada. */
function queSeHabiaEncontrado({ ventas, delDia }: VentasPorLigar): string | null {
  if (ventas.length === 0) {
    return delDia?.cuantas ? `es_otra_venta: ${delDia.cuantas} ventas sin factura de ese día` : null;
  }
  const ningunaSePuede = ventas.every(({ motivo }) => motivo !== null);
  const motivo = ningunaSePuede ? 'corresponde a ventas que no se pueden ligar' : 'es_otra_venta';
  return `${motivo}: ${ventas.map(({ numero }) => numero).join(', ')}`;
}

const conservar = (solicitud: SolicitudDeDocumentoDeVenta): LigaDeUnRegistro => ({ solicitud, preparada: null });

/**
 * La pregunta «¿es la factura de una venta ya anotada?» y sus dos respuestas, dentro de la transacción del registro
 * (VCJ-9). Con «sí» la factura no va a la cartera si las ventas son de contado, y sustituye sus cargos si son fiadas.
 */
export class LigaDelDocumento {
  constructor(private readonly dependencias: DependenciasDeLaLiga) {}

  /** Antes de armar el documento: bloquea las ventas contestadas e impone destino y mes. */
  async preparar(operador: Operador, solicitud: SolicitudDeDocumentoDeVenta): Promise<LigaDeUnRegistro> {
    const ventaIds = solicitud.ventasAnotadas ?? [];
    if (ventaIds.length === 0) return conservar(solicitud);
    if (solicitud.esOtraVenta) throw new LigaNoValida('Diga que es de esas ventas o que es otra venta, no las dos.');
    if (solicitud.liquidacion?.length) {
      throw new LigaNoValida('Lo de una venta ya anotada no se vuelve a cobrar: quite cómo se liquida.');
    }
    const { clienteId, fechaEmision } = solicitud;
    const preparada = await this.dependencias.ventasAnotadas.preparar(operador, {
      ...{ ventaIds, clienteId },
      fecha: fechaEmision,
    });
    const destino = preparada.cargoIds.length > 0 ? ('cuentas-por-cobrar' as const) : ('ninguno' as const);
    const fechaDelImpuesto = solicitud.fechaDelImpuesto ?? mesPropuesto(preparada.ventas, fechaEmision);
    return { solicitud: { ...solicitud, destino, fechaDelImpuesto }, preparada };
  }

  /**
   * Con el documento armado y antes de guardarlo: revisa el mes, que el total sea el de las ventas y, sin respuesta,
   * pregunta. Devuelve los avisos.
   * @throws FacturaDeVentaAnotada, LigaNoValida, MesDelImpuestoNoValido, CambioDeRegimenEntreMeses
   */
  async revisar(
    operador: Operador,
    documento: DocumentoDeVenta,
    datos: LigaDeUnRegistro & { fechaDeInicio: string | null },
  ): Promise<string[]> {
    const { solicitud, preparada } = datos;
    // Lo que registra una venta pregunta en Ventas, antes de mover nada.
    const deUnaVenta = Boolean(solicitud.moduloDeOrigen);
    if (!deUnaVenta) await this.revisarElMes(operador, documento, datos);
    if (preparada) return this.avisosDe(documento, preparada);
    if (!deUnaVenta && !solicitud.esOtraVenta) await this.preguntar(operador, documento);
    return [];
  }

  private avisosDe(documento: DocumentoDeVenta, { ventas }: LigaPreparada): string[] {
    if (!esFacturaDeVenta(documento.tipo)) throw new LigaNoValida('Solo una factura puede cubrir ventas ya anotadas.');
    const total = ventas.reduce((suma, venta) => suma + venta.totalCentavos, 0);
    if (total !== documento.totales.total) {
      throw new LigaNoValida('El total de la factura no es la suma de las ventas elegidas.');
    }
    const iva = documento.lineas.reduce((suma, linea) => suma + linea.iva, 0);
    return avisosDeLaLiga(ventas, { ivaCentavos: iva, lineas: documento.lineas.length });
  }

  private async revisarElMes(
    operador: Operador,
    documento: DocumentoDeVenta,
    { solicitud, preparada, fechaDeInicio }: LigaDeUnRegistro & { fechaDeInicio: string | null },
  ): Promise<void> {
    const { tipo, periodo, fechaEmision } = documento;
    const motivo = solicitud.motivoDelImpuesto ?? null;
    exigirMesDelImpuesto({ tipo, periodo, fechaEmision, fechaDeInicio, motivo, ligadas: preparada });
    if (periodo === primerDiaDelMes(fechaEmision)) return;
    const { historial } = this.dependencias;
    const [entonces, hoy] = [
      await historial.regimenEn(operador.empresaId, periodo, false),
      await historial.regimenEn(operador.empresaId, primerDiaDelMes(fechaEmision), false),
    ];
    if (entonces?.regimenIva !== hoy?.regimenIva) throw new CambioDeRegimenEntreMeses();
  }

  private async buscar(operador: Operador, documento: DocumentoDeVenta): Promise<VentasPorLigar | null> {
    const { ventasAnotadas } = this.dependencias;
    if (!esFacturaDeVenta(documento.tipo) || !(await ventasAnotadas.activo(operador))) return null;
    const { clienteId, fechaEmision, totales } = documento;
    const conLoDelDia = clienteId === null && documento.regimenIvaDeLaEmpresa.startsWith('pequeno_contribuyente');
    return ventasAnotadas.buscar(operador, {
      ...{ clienteId, totalCentavos: totales.total, conLoDelDia },
      fecha: fechaEmision,
    });
  }

  private async preguntar(operador: Operador, documento: DocumentoDeVenta): Promise<void> {
    const halladas = await this.buscar(operador, documento);
    if (halladas && (halladas.ventas.length > 0 || halladas.delDia?.cuantas)) {
      throw new FacturaDeVentaAnotada(halladas);
    }
  }

  /** «Es otra venta» deja constancia de lo que se había encontrado. */
  private async auditarQueEsOtra(
    operador: Operador,
    documento: DocumentoDeVenta,
    solicitud: SolicitudDeDocumentoDeVenta,
  ) {
    if (!solicitud.esOtraVenta) return;
    const halladas = await this.buscar(operador, documento);
    const motivo = halladas && queSeHabiaEncontrado(halladas);
    if (motivo) await this.auditar(documento.id, motivo.slice(0, 300));
  }

  /**
   * Con la factura guardada: la regularización de las ventas, o el rastro de «es otra venta», y el porqué del mes del
   * impuesto.
   */
  async cerrar(operador: Operador, documento: DocumentoDeVenta, { solicitud, preparada }: LigaDeUnRegistro) {
    if (preparada) {
      await this.dependencias.ventasAnotadas.guardar(operador, {
        documentoId: documento.id,
        ventaIds: preparada.ventas.map(({ ventaId }) => ventaId),
        fecha: documento.fechaEmision,
        factura: [documento.serie, documento.numero].filter(Boolean).join('-'),
        totalCentavos: documento.totales.total,
      });
    } else {
      await this.auditarQueEsOtra(operador, documento, solicitud);
    }
    const motivo = solicitud.motivoDelImpuesto;
    if (motivo) await this.auditar(documento.id, `mes_del_impuesto: ${motivo}`);
  }

  private async auditar(documentoId: string, motivo: string): Promise<void> {
    const guardado = await this.dependencias.repositorio.buscar(documentoId, false);
    if (!guardado) throw new RecursoNoEncontrado('El documento');
    const { auditoria } = this.dependencias;
    await auditoria.registrar({
      recurso: 'libro-de-ventas.documentos',
      registroId: documentoId,
      accion: 'confirmar',
      anterior: guardado.ficha,
      motivo,
    });
  }
}
