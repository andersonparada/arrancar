import type { AnulacionDeFacturaDeUnaVenta } from '../../../../core/contratos/libro-de-ventas-facturas-de-venta.contratos.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { exigirBajaDesdeSuOrigen } from '../../../dominio/factura-de-una-venta.js';
import { FacturaAnuladaEnLaSat } from '../../../dominio/errores-de-una-venta.js';
import type {
  DestinosDeVenta,
  DocumentoGuardadoDeVenta,
  RepositorioDeDocumentosDeVenta,
} from '../../puertos/puertos-de-documentos.js';
import type { RepositorioDeDteEmitidos } from '../../puertos/puertos-de-la-bandeja.js';
import type { AnularDocumentoDeVenta } from './anular-documento-de-venta.js';
import { avisarAnulacion } from './bajas-con-el-destino.js';

interface Dependencias {
  anular: AnularDocumentoDeVenta;
  unidadDeTrabajo: Pick<UnidadDeTrabajo, 'ejecutar'>;
  repositorio: Pick<RepositorioDeDocumentosDeVenta, 'buscar' | 'resolverPendienteEnDestino'>;
  destinos: DestinosDeVenta;
  filasDeLaBandeja: Pick<RepositorioDeDteEmitidos, 'buscarPorAutorizacion'>;
}

const anuladaEnLaSat = ({ ficha }: DocumentoGuardadoDeVenta) => ficha.anulacion?.causa === 'fel_anulada_en_la_sat';

/**
 * Atiende `libro-de-ventas.anular_documento` dentro de la transacción de la venta: las reglas son las de anular en el
 * libro (notas vigentes, mes declarado, cobros que la cartera no deje quitar), y es el único camino para una factura
 * nacida de una venta.
 */
export class AnularFacturaDeUnaVenta {
  constructor(private readonly dependencias: Dependencias) {}

  /** @throws FacturaQueNoEsDeUnaVenta, FacturaAnuladaEnLaSat y las de `AnularDocumentoDeVenta`. */
  async ejecutar(operador: Operador, anulacion: AnulacionDeFacturaDeUnaVenta) {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const guardado = await this.dependencias.repositorio.buscar(anulacion.documentoId, true);
      if (guardado && anulacion.causa === 'error_de_captura') await this.exigirQueLaSatNoLaAnulara(guardado);
      if (guardado && anuladaEnLaSat(guardado)) return this.completarLaYaAnulada(operador, guardado, anulacion);
      const { documento, avisos } = await this.dependencias.anular.ejecutar(operador, anulacion, {
        desdeLaVenta: true,
        motivoDelMesDeclarado: anulacion.motivoDelMesDeclarado,
      });
      return { fechaDeAnulacion: documento.anulacion!.fecha, avisos };
    });
  }

  /** Lo anulado en la SAT sigue ocupando su número: no se puede tratar como un error de captura. */
  private async exigirQueLaSatNoLaAnulara(guardado: DocumentoGuardadoDeVenta): Promise<void> {
    const { autorizacionFel } = guardado.ficha;
    const fila = autorizacionFel
      ? await this.dependencias.filasDeLaBandeja.buscarPorAutorizacion(autorizacionFel, true)
      : null;
    if (!anuladaEnLaSat(guardado) && fila?.instantanea().estadoSat !== 'anulado') return;
    throw new FacturaAnuladaEnLaSat(
      'La SAT ya tiene anulada esta factura. Anule la venta con la causa «Anulada en la SAT».',
    );
  }

  /**
   * La anulación de la SAT ya se había reflejado en el libro (pudo hacerse con Ventas y cobros apagado): solo falta
   * que la cartera quite el cargo, que ya no tiene recibos, y el documento deja de estar pendiente en su destino. La
   * fecha que vale es la del libro (la de la bandeja de la SAT).
   */
  private async completarLaYaAnulada(
    operador: Operador,
    { ficha, hechos }: DocumentoGuardadoDeVenta,
    { motivo }: AnulacionDeFacturaDeUnaVenta,
  ) {
    exigirBajaDesdeSuOrigen(hechos, true);
    const aviso = { documentoId: ficha.id, destino: ficha.destino, motivo };
    const { avisos } = await avisarAnulacion(this.dependencias.destinos, operador, aviso);
    await this.dependencias.repositorio.resolverPendienteEnDestino(ficha.id);
    return { fechaDeAnulacion: ficha.anulacion!.fecha, avisos };
  }
}
