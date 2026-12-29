import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { PublicadorEventos } from '../../../../core/compartido/aplicacion/publicador-eventos.js';
import { aCentavos, deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { TotalDistintoDelRecibo } from '../../../dominio/errores-de-respaldo.js';
import type { DocumentoDeCompra } from '../../../dominio/documento-de-compra.js';
import { ReciboRespaldado } from '../../../dominio/eventos.js';
import {
  avisoDeFacturaTardia,
  exigirMismaDeuda,
  exigirRecibible,
  rebajaDeLinea,
} from '../../../dominio/respaldo-de-recibo.js';
import type { FacturaDeReciboDto, FacturaDeReciboSolicitada, RebajaDeCostoDto } from '../../dto/respaldo.dto.js';
import type { RepositorioDeDocumentosGuardados } from '../../puertos/puertos-de-baja-de-documentos.js';
import type {
  LineaDelRecibo,
  RepartoDeLaRebaja,
  RepositorioDeRespaldos,
  VecinosDelRespaldo,
} from '../../puertos/puertos-de-respaldo.js';
import { dtoDeDocumento } from '../documentos/dto-de-documento.js';
import { GuardadorDeDocumentos, type DependenciasDelGuardador } from '../documentos/guardador-de-documentos.js';
import { PreparadorDeDocumento, type DocumentoPreparado } from '../documentos/preparador-de-documento.js';
import { solicitudDeLaFactura } from './solicitud-de-la-factura.js';

interface Dependencias extends DependenciasDelGuardador {
  guardados: RepositorioDeDocumentosGuardados;
  respaldos: RepositorioDeRespaldos;
  vecinosDelRespaldo: VecinosDelRespaldo;
  publicadorEventos: PublicadorEventos;
}

export interface PeticionDeFacturaDeRecibo {
  reciboId: string;
  factura: FacturaDeReciboSolicitada;
  /** Hace todo y lo deshace: muestra lo que va a pasar y sus rechazos antes de confirmar. */
  ensayo: boolean;
}

/** Deshace la unidad de trabajo del ensayo y lleva fuera lo que habría quedado. */
class FinDelEnsayo extends Error {
  constructor(readonly resultado: FacturaDeReciboDto) {
    super('ensayo');
  }
}

/** Lo que se rebaja de cada línea del recibo: el IVA acreditable de la misma línea en la factura. */
function rebajasPorLinea(factura: DocumentoDeCompra, lineas: readonly LineaDelRecibo[]) {
  return factura.lineas.map((linea) => {
    const delRecibo = lineas.find(({ numero }) => numero === linea.numero)!;
    return { ...delRecibo, montoCentavos: rebajaDeLinea(linea) };
  });
}

type Rebajas = ReturnType<typeof rebajasPorLinea>;

function resumenDe(rebajas: Rebajas, reparto: RepartoDeLaRebaja | null): RebajaDeCostoDto {
  const total = rebajas.reduce((suma, rebaja) => suma + rebaja.montoCentavos, 0);
  const { enBodegaCentavos = 0, yaUsadoCentavos = 0, sinRecibirCentavos = 0 } = reparto ?? {};
  return {
    total: deCentavos(total),
    enBodega: deCentavos(enBodegaCentavos),
    yaUsado: deCentavos(yaUsadoCentavos),
    sinRecibir: deCentavos(sinRecibirCentavos),
    gasto: deCentavos(total - enBodegaCentavos - yaUsadoCentavos - sinRecibirCentavos),
  };
}

/**
 * «Ya me dieron la factura» (FAC-LLEGA): registra en el libro la factura de un recibo, con las líneas del recibo, sin
 * crear otra deuda ni otra entrada a bodega, y saca del costo el IVA que da crédito, esté donde esté el producto. El
 * recibo sigue siendo la compra.
 */
export class RegistrarFacturaDeRecibo {
  private readonly preparador: PreparadorDeDocumento;
  private readonly guardador: GuardadorDeDocumentos;

  constructor(private readonly dependencias: Dependencias) {
    this.preparador = new PreparadorDeDocumento(dependencias);
    this.guardador = new GuardadorDeDocumentos(dependencias);
  }

  /**
   * @throws RecursoNoEncontrado, ReciboNoRespaldable, ReciboYaTieneFactura, TotalDistintoDelRecibo,
   *   FacturaObligaARetener y lo que rechace el registro o el módulo que ya costeó las líneas.
   */
  async ejecutar(operador: Operador, peticion: PeticionDeFacturaDeRecibo): Promise<FacturaDeReciboDto> {
    try {
      return await this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
        const resultado = await this.registrar(operador, peticion);
        if (peticion.ensayo) throw new FinDelEnsayo(resultado);
        return resultado;
      });
    } catch (error) {
      if (error instanceof FinDelEnsayo) return error.resultado;
      throw error;
    }
  }

  private async registrar(
    operador: Operador,
    { reciboId, factura }: PeticionDeFacturaDeRecibo,
  ): Promise<FacturaDeReciboDto> {
    const recibo = await this.recibo(reciboId, factura);
    const preparado = await this.preparar(operador, recibo, factura);
    exigirMismaDeuda(recibo, preparado.documento);
    await this.guardador.guardar(operador, preparado, new Set());
    await this.dependencias.respaldos.enlazar(preparado.documento.id, reciboId);
    const rebaja = await this.rebajar(operador, recibo, preparado.documento);
    return {
      documento: dtoDeDocumento(preparado.documento, true),
      avisos: [...preparado.avisos, ...avisoDeFacturaTardia(recibo.fechaEmision, factura.fechaEmision)],
      rebaja,
    };
  }

  private async recibo(reciboId: string, factura: FacturaDeReciboSolicitada): Promise<DocumentoDeCompra> {
    const guardado = await this.dependencias.guardados.buscar(reciboId, true);
    if (!guardado) throw new RecursoNoEncontrado('El recibo');
    const { documento, estado, respaldo } = guardado;
    exigirRecibible({ documento, estado, facturaQueLoRespalda: respaldo.factura?.etiqueta ?? null });
    const escrito = aCentavos(factura.total);
    if (escrito !== documento.totales.total)
      throw new TotalDistintoDelRecibo(deCentavos(documento.totales.total), deCentavos(escrito));
    return documento;
  }

  /** Se calcula dos veces solo si el recibo era de un régimen sin crédito y la factura cae en uno con crédito. */
  private async preparar(
    operador: Operador,
    recibo: DocumentoDeCompra,
    factura: FacturaDeReciboSolicitada,
  ): Promise<DocumentoPreparado> {
    const opciones = {
      bloquearFactura: true,
      puedeAjustarRetenciones: false,
      exigirDestino: true,
      bloquearPeriodo: true,
    };
    const primero = await this.preparador.preparar(operador, solicitudDeLaFactura(recibo, factura, false), opciones);
    const ganaCredito =
      recibo.regimenIvaDeLaEmpresa !== 'general' && primero.documento.regimenIvaDeLaEmpresa === 'general';
    if (!ganaCredito) return primero;
    return this.preparador.preparar(operador, solicitudDeLaFactura(recibo, factura, true), opciones);
  }

  /** Saca el IVA acreditable del costo: avisa a quien ya lo costeó, rebaja la bodega y, al final, anota el hecho contable. */
  private async rebajar(
    operador: Operador,
    recibo: DocumentoDeCompra,
    factura: DocumentoDeCompra,
  ): Promise<RebajaDeCostoDto> {
    const { respaldos, vecinosDelRespaldo: vecinos } = this.dependencias;
    const rebajas = rebajasPorLinea(factura, await respaldos.lineas(recibo.id));
    const conRebaja = rebajas.filter((rebaja) => rebaja.montoCentavos > 0);
    if (conRebaja.length === 0) return resumenDe(rebajas, null);
    await vecinos.exigirCostoLibre(operador, {
      reciboId: recibo.id,
      lineaIds: conRebaja.map(({ lineaId }) => lineaId),
    });
    const reparto = await vecinos.rebajarInventario(operador, {
      reciboId: recibo.id,
      facturaId: factura.id,
      fecha: factura.fechaRecepcion,
      lineas: conRebaja,
    });
    await respaldos.fijarRebajas(conRebaja);
    // Contabilidad publica al final: sus candados van después de los de la línea, el artículo y la bodega.
    await this.publicar(recibo, factura, conRebaja);
    return resumenDe(rebajas, reparto);
  }

  private publicar(recibo: DocumentoDeCompra, factura: DocumentoDeCompra, rebajas: Rebajas): Promise<void> {
    return this.dependencias.publicadorEventos.publicar([
      new ReciboRespaldado({
        empresaId: factura.empresaId,
        documentoId: factura.id,
        reciboId: recibo.id,
        fechaDelRecibo: recibo.fechaEmision,
        fecha: factura.fechaRecepcion,
        serie: factura.serie,
        numero: factura.numero,
        lineas: rebajas.map(({ numero, enPuente, montoCentavos }) => ({
          conceptoId: factura.lineas.find((linea) => linea.numero === numero)!.conceptoId,
          enPuente,
          ivaCentavos: montoCentavos,
        })),
      }),
    ]);
  }
}
