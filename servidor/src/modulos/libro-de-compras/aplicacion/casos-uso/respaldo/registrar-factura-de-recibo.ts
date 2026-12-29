import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { avisoDeFacturaTardia, avisoDeRedondeo, exigirSinRetenciones } from '../../../dominio/respaldo-de-recibo.js';
import type { FacturaDeReciboDto, FacturaDeReciboSolicitada } from '../../dto/respaldo.dto.js';
import type { RepositorioDeDocumentosGuardados } from '../../puertos/puertos-de-baja-de-documentos.js';
import { dtoDeDocumento } from '../documentos/dto-de-documento.js';
import { GuardadorDeDocumentos, type DependenciasDelGuardador } from '../documentos/guardador-de-documentos.js';
import { PreparadorDeDocumento, type DocumentoPreparado } from '../documentos/preparador-de-documento.js';
import { lugaresEnLaFactura, rebajarElCosto, type DependenciasDelCosto } from './costo-de-los-recibos.js';
import { recibosDeLaFactura } from './recibos-de-la-factura.js';
import { solicitudDeLaFactura, type RecibosDeLaFactura } from './solicitud-de-la-factura.js';

interface Dependencias extends DependenciasDelGuardador, DependenciasDelCosto {
  guardados: RepositorioDeDocumentosGuardados;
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

/**
 * «Ya me dieron la factura» (FAC-LLEGA): registra en el libro la factura de uno o varios recibos, con las líneas de
 * todos, sin crear otra deuda ni otra entrada a bodega, y saca del costo el IVA que da crédito, esté donde esté el
 * producto. Cada recibo sigue siendo su compra.
 */
export class RegistrarFacturaDeRecibo {
  private readonly preparador: PreparadorDeDocumento;
  private readonly guardador: GuardadorDeDocumentos;

  constructor(private readonly dependencias: Dependencias) {
    this.preparador = new PreparadorDeDocumento(dependencias);
    this.guardador = new GuardadorDeDocumentos(dependencias);
  }

  /**
   * @throws RecursoNoEncontrado, ReciboNoRespaldable, ReciboYaTieneFactura, RecibosNoJuntables,
   *   TotalDistintoDelRecibo, FacturaObligaARetener y lo que rechace el registro o el módulo que ya costeó las líneas.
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
    const de = await recibosDeLaFactura(this.dependencias.guardados, {
      reciboIds: [reciboId, ...factura.otrosRecibos],
      total: factura.total,
    });
    const preparado = await this.preparar(operador, de, factura);
    exigirSinRetenciones(preparado.documento);
    await this.guardador.guardar(operador, preparado, new Set());
    await this.dependencias.respaldos.enlazar(preparado.documento.id, lugaresEnLaFactura(de.recibos));
    const datos = { factura: preparado.documento, recibos: de.recibos };
    const rebaja = await rebajarElCosto(this.dependencias, operador, datos);
    const tardia = avisoDeFacturaTardia(de.recibos[0]!.fechaEmision, factura.fechaEmision);
    return {
      documento: dtoDeDocumento(preparado.documento, true),
      avisos: [...preparado.avisos, ...avisoDeRedondeo(de.diferenciaCentavos), ...tardia],
      rebaja,
    };
  }

  /** Se calcula dos veces solo si los recibos eran de un régimen sin crédito y la factura cae en uno con crédito. */
  private async preparar(
    operador: Operador,
    de: RecibosDeLaFactura,
    factura: FacturaDeReciboSolicitada,
  ): Promise<DocumentoPreparado> {
    const opciones = {
      bloquearFactura: true,
      puedeAjustarRetenciones: false,
      exigirDestino: true,
      bloquearPeriodo: true,
    };
    const primero = await this.preparador.preparar(operador, solicitudDeLaFactura(de, factura, false), opciones);
    const ganaCredito =
      de.recibos[0]!.regimenIvaDeLaEmpresa !== 'general' && primero.documento.regimenIvaDeLaEmpresa === 'general';
    if (!ganaCredito) return primero;
    return this.preparador.preparar(operador, solicitudDeLaFactura(de, factura, true), opciones);
  }
}
