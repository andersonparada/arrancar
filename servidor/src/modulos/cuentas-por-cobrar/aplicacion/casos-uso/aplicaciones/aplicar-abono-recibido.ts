import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { avisoDeSaldoLibre } from '../../../dominio/avisos.js';
import { etiquetaDe, type DocumentoPorCobrar } from '../../../dominio/documento-por-cobrar.js';
import { fechaMinimaDeAplicacion } from '../../../dominio/aplicacion-de-abono.js';
import { repartirAbono } from '../../../dominio/reparto-de-abono.js';
import type { ConsultasDeDocumentos } from '../../puertos/puertos-de-consultas.js';
import type { LibroDeVentasProcesado, RepositorioDeAplicaciones } from '../../puertos/puertos-de-aplicaciones.js';
import type { RepositorioDeDocumentos } from '../../puertos/puertos-de-documentos.js';

interface Dependencias {
  documentos: RepositorioDeDocumentos;
  consultas: ConsultasDeDocumentos;
  aplicaciones: RepositorioDeAplicaciones;
  libro: LibroDeVentasProcesado;
}

/** Lo que `RecibirDocumento` necesita de la aplicación automática: se puede cambiar en las pruebas. */
export interface AplicadorDeAbonoRecibido {
  ejecutar(operador: Operador, abono: DocumentoPorCobrar): Promise<string[]>;
}

/**
 * Aplica sola una nota de crédito o de abono recién recibida al cargo que corrige, hasta lo que falta cobrar (§6.5 de
 * cartera); el resto queda libre como saldo a favor y se avisa. Corre dentro de la transacción de `RecibirDocumento`, así
 * que si algo falla no queda ni el abono. Bloquea el cargo, avisa a Libro de ventas que ya tiene aplicaciones (la
 * primera aplicación lo marca como procesado) y no audita: es un alta (queda `creado_por`). Una nota sin cargo en la
 * cartera, o sobre un cargo que ya no está vigente, no se aplica y queda libre.
 */
export class AplicarAbonoRecibido implements AplicadorDeAbonoRecibido {
  constructor(private readonly dependencias: Dependencias) {}

  async ejecutar(operador: Operador, abono: DocumentoPorCobrar): Promise<string[]> {
    const cargo = await this.cargoDelAbono(abono);
    if (!cargo) return [];
    const { consultas, aplicaciones, libro } = this.dependencias;
    const saldoCentavos = (await consultas.buscar(cargo.id))?.saldoCentavos ?? 0;
    const reparto = repartirAbono(abono.totalCentavos, [{ id: cargo.id, saldoCentavos }]);
    const fecha = fechaMinimaDeAplicacion([abono, cargo]);
    await aplicaciones.agregar(
      reparto.aplicaciones.map(({ cargoId, montoCentavos }) => ({
        abonoId: abono.id,
        cargoId,
        clienteId: abono.clienteId,
        montoCentavos,
        fecha,
      })),
    );
    if (reparto.aplicaciones.length > 0 && cargo.documentoId) await libro.marcar(operador, cargo.documentoId, true);
    return avisoDeSaldoLibre(etiquetaDe(abono), reparto.saldoLibreCentavos);
  }

  private async cargoDelAbono(abono: DocumentoPorCobrar): Promise<DocumentoPorCobrar | null> {
    if (abono.clase !== 'abono' || abono.documentoAfectadoId === null) return null;
    const cargo = await this.dependencias.documentos.buscarPorId(abono.documentoAfectadoId, true);
    return cargo && cargo.clase === 'cargo' && cargo.estado === 'vigente' ? cargo : null;
  }
}
