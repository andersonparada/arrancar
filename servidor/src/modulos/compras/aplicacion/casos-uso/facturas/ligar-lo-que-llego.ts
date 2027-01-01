import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { OrdenNoEditable } from '../../../dominio/errores.js';
import { cobra } from '../../../dominio/liga-con-factura.js';
import type { LigaHechaDto } from '../../dto/factura.dto.js';
import type { DocumentoDeCompra, FilaDeLiga } from '../../puertos/facturas.js';
import { ordenBloqueada, ordenLeida } from '../ordenes/dependencias.js';
import { RECURSO_DE_FACTURAS, type DependenciasDeFacturas } from './dependencias.js';
import { lineaParaLaBodega } from './ligar-con-la-bodega.js';

export interface PedidoDeLigarEnBodega {
  ligaId: string;
  claveDeIdempotencia: string;
  motivoDeLaDiferencia: string | null;
  verCostos: boolean;
}

interface Tomado {
  documento: DocumentoDeCompra;
  filas: FilaDeLiga[];
}

const NADA = 'En bodega no queda nada por ligar de esta factura.';

export class LigarEnBodegaLoQueLlego {
  constructor(private readonly dependencias: DependenciasDeFacturas) {}

  /**
   * Lo que llegó después de ligar la factura se liga también en Inventarios, sin desligar lo demás; lo ya ligado no se
   * toca, así que sirve con la factura autorizada o pagada. Repetir la solicitud no liga dos veces.
   * @throws RecursoNoEncontrado, OrdenNoEditable y lo de Inventarios.
   */
  ejecutar(operador: Operador, pedido: PedidoDeLigarEnBodega): Promise<LigaHechaDto> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const tomado = await this.tomar(pedido.ligaId);
      const hecha = await this.ligarAlla(operador, pedido, tomado);
      await this.dependencias.facturas.anotarLigaDeBodega(tomado.filas, hecha.ligaDeBodegaId);
      await this.avisarALasOrdenes(tomado.filas);
      await this.auditar(pedido.ligaId, tomado, hecha.ligaDeBodegaId);
      return { ligaId: pedido.ligaId, avisos: hecha.avisos };
    });
  }

  /** Primero la factura y después se vuelve a leer la liga, como al desligar. */
  private async tomar(ligaId: string): Promise<Tomado> {
    const { facturas } = this.dependencias;
    const [vista] = await facturas.deLaLiga(ligaId);
    if (!vista) throw new RecursoNoEncontrado('La liga');
    await facturas.bloquearDocumentos([vista.documentoDeCompraId]);
    const filas = await facturas.deLaLiga(ligaId);
    if (filas.some((fila) => !fila.vigente)) throw new OrdenNoEditable('Esa factura ya se desligó.');
    const documento = (await facturas.documento(vista.documentoDeCompraId))!;
    const factura = cobra(documento.tipo) && documento.tipo !== 'nota_de_debito';
    if (!documento.vigente || !factura || documento.moneda !== 'GTQ') throw new OrdenNoEditable(NADA);
    return { documento, filas };
  }

  private async lineas(filas: readonly FilaDeLiga[]) {
    const entradas = await this.dependencias.facturas.entradasDeRecibos(filas.map((f) => f.lineaDeOrdenId));
    const lineas = [];
    for (const fila of filas) {
      if (!entradas.some((e) => e.lineaDeOrdenId === fila.lineaDeOrdenId)) continue;
      const orden = await ordenLeida(this.dependencias, fila.ordenId);
      const linea = orden.lineas.find((l) => l.id === fila.lineaDeOrdenId)!;
      lineas.push(lineaParaLaBodega({ fila, linea }, entradas));
    }
    if (lineas.length === 0) throw new OrdenNoEditable(NADA);
    return lineas;
  }

  private async ligarAlla(operador: Operador, pedido: PedidoDeLigarEnBodega, { documento, filas }: Tomado) {
    const { claveDeIdempotencia, motivoDeLaDiferencia, verCostos } = pedido;
    const { ligaId, avisos } = await this.dependencias.bodegaDeFacturas.ligar(operador, {
      ...{ documentoDeCompraId: documento.id, verCostos, claveDeIdempotencia, motivoDeLaDiferencia },
      lineas: await this.lineas(filas),
    });
    if (ligaId === null) throw new OrdenNoEditable(NADA);
    return { ligaDeBodegaId: ligaId, avisos };
  }

  private async avisarALasOrdenes(filas: readonly FilaDeLiga[]): Promise<void> {
    for (const id of [...new Set(filas.map((f) => f.ordenId))].sort()) {
      const orden = await ordenBloqueada(this.dependencias, id);
      orden.anotarFactura();
      await this.dependencias.repositorio.guardar(orden);
    }
  }

  private auditar(ligaId: string, { documento }: Tomado, ligaDeBodegaId: string): Promise<void> {
    return this.dependencias.auditoria.registrar({
      recurso: RECURSO_DE_FACTURAS,
      registroId: ligaId,
      accion: 'asignar',
      anterior: { documentoDeCompraId: documento.id, documento: documento.numero, ligaDeBodegaId },
      motivo: 'Se ligó en bodega lo que llegó después',
    });
  }
}
