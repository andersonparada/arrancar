import { createHash, randomUUID } from 'node:crypto';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { LigaHechaDto, SolicitudDeLigaDeFactura } from '../../dto/factura.dto.js';
import { RecepcionYaGuardadaConOtrosDatos } from '../../errores.js';
import type { DocumentoDeCompra, EnvioDeLigaDeFactura } from '../../puertos/facturas.js';
import { ordenBloqueada } from '../ordenes/dependencias.js';
import { RECURSO_DE_FACTURAS, type DependenciasDeFacturas } from './dependencias.js';
import { ligarConLaBodega } from './ligar-con-la-bodega.js';
import { exigirLigable, prepararLiga, type ParteArmada } from './preparar-liga.js';

export interface PedidoDeLigarFactura {
  documentoId: string;
  solicitud: SolicitudDeLigaDeFactura;
  verCostos: boolean;
}

const huellaDe = (documentoId: string, { partes, motivoDeLaDiferencia }: SolicitudDeLigaDeFactura): string =>
  createHash('sha256').update(JSON.stringify({ documentoId, motivoDeLaDiferencia, partes })).digest('hex');

export class LigarFacturaAOrden {
  constructor(private readonly dependencias: DependenciasDeFacturas) {}

  /**
   * Liga una factura, recibo, factura especial o nota ya registrados a lo pedido, por línea y cantidad; lo que ya entró
   * a bodega se liga también en Inventarios, en la misma transacción. Repetir la solicitud devuelve la misma liga.
   * @throws RecursoNoEncontrado, OrdenInvalida, OrdenNoEditable, RecepcionYaGuardadaConOtrosDatos y lo de Inventarios.
   */
  ejecutar(operador: Operador, pedido: PedidoDeLigarFactura): Promise<LigaHechaDto> {
    const { documentoId, solicitud } = pedido;
    const envio = {
      claveDeIdempotencia: solicitud.claveDeIdempotencia,
      hashDelContenido: huellaDe(documentoId, solicitud),
    };
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const previa = await this.dependencias.facturas.porClave(envio.claveDeIdempotencia);
      if (!previa) return this.ligar(operador, pedido, envio);
      if (previa.hashDelContenido !== envio.hashDelContenido) throw new RecepcionYaGuardadaConOtrosDatos();
      return { ligaId: previa.ligaId, avisos: previa.avisos };
    });
  }

  /** La factura y, si es una nota, la que corrige: el primer candado. */
  private async tomarDocumento(documentoId: string): Promise<DocumentoDeCompra> {
    const { facturas } = this.dependencias;
    const previo = exigirLigable(await facturas.documento(documentoId));
    await facturas.bloquearDocumentos([previo.id, ...(previo.documentoAfectadoId ? [previo.documentoAfectadoId] : [])]);
    return exigirLigable(await facturas.documento(documentoId));
  }

  private async ligar(operador: Operador, pedido: PedidoDeLigarFactura, envio: EnvioDeLigaDeFactura) {
    const { facturas } = this.dependencias;
    const { solicitud, verCostos } = pedido;
    const documento = await this.tomarDocumento(pedido.documentoId);
    const ligaId = randomUUID();
    const partes = await prepararLiga(this.dependencias, { ligaId, documento, partes: solicitud.partes });
    const porLigar = { documento, solicitud, partes, verCostos };
    const bodega = await ligarConLaBodega(this.dependencias, operador, porLigar);
    await this.avisarALasOrdenes(partes);
    const filas = partes.map((parte) => ({
      ...parte.fila,
      facturaDeEntradaId: bodega.partes.has(parte) ? bodega.ligaId : null,
    }));
    await facturas.agregar(filas, { ...envio, avisos: bodega.avisos });
    await this.auditar(ligaId, documento, partes);
    return { ligaId, avisos: bodega.avisos };
  }

  /** Las órdenes se toman al final, por id; quien tenga una abierta debe volver a leerla. */
  private async avisarALasOrdenes(partes: readonly ParteArmada[]): Promise<void> {
    for (const id of [...new Set(partes.map((p) => p.orden.id))].sort()) {
      const orden = await ordenBloqueada(this.dependencias, id);
      orden.anotarFactura();
      await this.dependencias.repositorio.guardar(orden);
    }
  }

  private auditar(ligaId: string, documento: DocumentoDeCompra, partes: readonly ParteArmada[]): Promise<void> {
    return this.dependencias.auditoria.registrar({
      recurso: RECURSO_DE_FACTURAS,
      registroId: ligaId,
      accion: 'asignar',
      anterior: {
        documentoDeCompraId: documento.id,
        documento: documento.numero,
        partes: partes.map(({ fila }) => ({
          ordenId: fila.ordenId,
          cantidad: fila.cantidad,
          total: String(fila.total),
        })),
      },
      motivo: 'Se ligó la factura a la orden',
    });
  }
}
