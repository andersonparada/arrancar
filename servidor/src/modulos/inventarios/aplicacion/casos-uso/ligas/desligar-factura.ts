import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { LigaQueNoSeDeshace, LigaYaDeshecha } from '../../../dominio/errores-de-ligas.js';
import { EntradaDesligada } from '../../../dominio/eventos-por-facturar.js';
import { AnularDocumento, motivoValido } from '../movimientos/anular-documento.js';
import type { DocumentoPorLigar, LigaGuardada } from '../../puertos/ligas-por-facturar.js';
import { exigirMesAbierto, saldosDe, tomarEntradas } from './apoyo.js';
import { exigirModuloApagado } from './ordenante.js';
import { RECURSO_DE_LIGAS, type DependenciasDeLigas } from './dependencias.js';
import { datosDeLaLiga } from './eventos-de-la-liga.js';

export interface PedidoDeDesligar {
  ligaId: string;
  motivo: string;
  /** El módulo que la ordenó, cuando es él quien la deshace. */
  origen?: string;
}

export class DesligarFactura {
  constructor(private readonly dependencias: DependenciasDeLigas) {}

  /**
   * Deshace una liga y su ajuste (§7): lo ligado vuelve a estar por facturar. No se puede si el documento ya está
   * autorizado o pagado, si la factura del recibo ligado rebajó el IVA de lo ligado (una liga posterior a esa factura
   * sí se deshace) o si una nota de crédito tocó lo ligado.
   * @throws LigaQueNoSeDeshace, LigaYaDeshecha, MesCerrado, ExistenciaNegativa, RecursoNoEncontrado.
   */
  async ejecutar(operador: Operador, pedido: PedidoDeDesligar): Promise<void> {
    const motivo = motivoValido(pedido.motivo);
    await this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const { liga, factura } = await this.revisar(operador, pedido);
      await exigirMesAbierto(this.dependencias, operador, liga.fecha);
      const anulacion = { motivo, usuarioId: operador.usuarioId, ahora: new Date() };
      await this.dependencias.ligas.deshacer(liga.id, anulacion);
      await this.anularAjustes(operador, liga, motivo);
      const datos = datosDeLaLiga(operador, liga, factura.proveedorId);
      await this.dependencias.publicadorEventos.publicar([new EntradaDesligada(datos)]);
      await this.dependencias.auditoria.registrar({
        recurso: RECURSO_DE_LIGAS,
        registroId: liga.id,
        accion: 'quitar',
        anterior: { ...datos },
        motivo,
      });
    });
  }

  /** Toma los candados en el orden de §8 y revisa que nada dependa de la liga. */
  private async revisar(operador: Operador, { ligaId, origen }: PedidoDeDesligar) {
    const { ligas, lineas, almacen, vecinos } = this.dependencias;
    // Primero la factura y después la liga: el mismo orden de quien liga desde otro módulo.
    const vista = await ligas.buscar(ligaId, true);
    if (!vista) throw new RecursoNoEncontrado('La liga');
    await lineas.bloquear(vista.renglones.map((r) => r.lineaId));
    const liga = (await ligas.buscar(ligaId))!;
    if (liga.estado === 'anulado') throw new LigaYaDeshecha();
    if (!origen && liga.moduloDeOrigen) await exigirModuloApagado(this.dependencias, operador, liga.moduloDeOrigen);
    const entradas = await tomarEntradas(
      this.dependencias,
      liga.renglones.map((r) => r.entradaId),
    );
    const factura = (await ligas.documento(liga.documentoDeCompraId))!;
    await this.exigirSinRebajaDeSuFactura(factura, liga);
    await vecinos.exigirLibre(operador, factura.id);
    const saldos = await saldosDe(this.dependencias, entradas.keys());
    await almacen.bloquear([...saldos.values()].map((saldo) => saldo.articuloId));
    await this.exigirSinNotas(liga);
    return { liga, factura };
  }

  private async exigirSinRebajaDeSuFactura(documento: DocumentoPorLigar, liga: LigaGuardada): Promise<void> {
    if (documento.tipo === 'recibo' && (await this.dependencias.ligas.rebajadaPorSuFactura(liga)))
      throw new LigaQueNoSeDeshace('El recibo ligado ya tiene su factura: anúlela primero.');
  }

  private async exigirSinNotas({ renglones, documentoDeCompraId }: LigaGuardada): Promise<void> {
    const movimientos = renglones.map((r) => r.movimientoId);
    if (await this.dependencias.ligas.hayNotasSobre(movimientos, documentoDeCompraId))
      throw new LigaQueNoSeDeshace('Una nota de crédito ya devolvió o rebajó lo ligado: anule primero eso.');
  }

  private async anularAjustes(operador: Operador, liga: LigaGuardada, motivo: string): Promise<void> {
    const { documentos, publicadorEventos } = this.dependencias;
    for (const { documentoDeAjusteId } of liga.renglones) {
      if (!documentoDeAjusteId) continue;
      const documento = (await documentos.buscar(documentoDeAjusteId))!;
      const anulador = new AnularDocumento(this.dependencias, documento.clase);
      const pedido = { documentoId: documento.id, motivo };
      await publicadorEventos.publicar(await anulador.anularEnLaTransaccion(operador, pedido));
    }
  }
}
