import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { deDiezmilesimas } from '../../../dominio/decimales.js';
import type { DocumentoDto, VistaDelKardex } from '../../dto/documento.dto.js';
import { documentoSegunLaVista } from '../../kardex/vista-del-kardex.js';
import type { LigadoDeLaFactura } from '../../puertos/consultas-de-recepciones.js';
import type { DependenciasDeRecepciones } from './dependencias-de-recepciones.js';

type Lectura = Pick<DependenciasDeRecepciones, 'unidadDeTrabajo' | 'consultas' | 'recepciones'>;

/** La entrada como una recepción de la factura: solo lo ligado a ella, y por la cantidad ligada. */
function comoRecepcion(entrada: DocumentoDto, facturaId: string, ligado: readonly LigadoDeLaFactura[]): DocumentoDto {
  const cantidades = new Map(ligado.map((l) => [l.movimientoId, deDiezmilesimas(l.cantidad)]));
  const renglones = entrada.renglones
    .filter((renglon) => cantidades.has(renglon.movimientoId))
    .map((renglon) => ({ ...renglon, cantidad: cantidades.get(renglon.movimientoId)! }));
  return { ...entrada, documentoDeCompraId: facturaId, renglones };
}

export class ListarRecepcionesDeUnaFactura {
  constructor(private readonly dependencias: Lectura) {}

  /**
   * Las recepciones vigentes de una factura del libro y lo que se le ligó de «Me llegó», con sus renglones, para elegir
   * qué devolver al proveedor. Las ve quien puede recibir (no hace falta `existencias.ver`); las bodegas que no ve el
   * usuario no aparecen.
   */
  ejecutar(operador: Operador, documentoDeCompraId: string, vista: VistaDelKardex): Promise<DocumentoDto[]> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const filtros = { clase: 'recepcion_de_compra', estado: 'vigente', documentoDeCompraId } as const;
      const recibidas = await consultas.documentos(filtros);
      const ligadas = await this.ligadas(documentoDeCompraId);
      return [...recibidas, ...ligadas].map((documento) => documentoSegunLaVista(documento, vista));
    });
  }

  private async ligadas(facturaId: string): Promise<DocumentoDto[]> {
    const { consultas, recepciones } = this.dependencias;
    const ligado = await recepciones.ligadoDeLaFactura(facturaId);
    if (ligado.length === 0) return [];
    // Por la lista: la entrada de una bodega que el usuario no ve simplemente no sale.
    const entradas = await consultas.documentos({ clase: 'entrada_por_facturar', estado: 'vigente' });
    const conLigado = new Set(ligado.map((l) => l.documentoId));
    return entradas.filter((e) => conLigado.has(e.id)).map((e) => comoRecepcion(e, facturaId, ligado));
  }
}
