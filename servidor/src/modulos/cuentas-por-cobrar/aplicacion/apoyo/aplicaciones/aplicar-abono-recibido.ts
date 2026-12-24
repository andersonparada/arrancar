import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { avisoDeSaldoLibre } from '../../../dominio/avisos.js';
import { etiquetaDe, type DocumentoPorCobrar } from '../../../dominio/documento-por-cobrar.js';
import { fechaMinimaDeAplicacion } from '../../../dominio/aplicacion-de-abono.js';
import { repartirAbono } from '../../../dominio/reparto-de-abono.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { CabidaDeMovimientos } from '../../puertos/puertos-de-castigos.js';
import { reaperturas } from '../saldo-reabierto.js';
import type { ConsultasDeDocumentos } from '../../puertos/puertos-de-consultas.js';
import type { LibroDeVentasProcesado, RepositorioDeAplicaciones } from '../../puertos/puertos-de-aplicaciones.js';
import type { RepositorioDeDocumentos } from '../../puertos/puertos-de-documentos.js';
import { unoPorUno } from '../../../../core/compartido/aplicacion/concurrencia.js';

interface Dependencias {
  documentos: RepositorioDeDocumentos;
  consultas: ConsultasDeDocumentos;
  aplicaciones: RepositorioDeAplicaciones;
  libro: LibroDeVentasProcesado;
  cabida: CabidaDeMovimientos;
  reloj: Reloj;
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
    const cargos = await this.cargosDelAbono(abono);
    if (cargos.length === 0) return [];
    const reparto = repartirAbono(abono.totalCentavos, await this.conSaldo(cargos));
    const { aplicaciones, cabida, reloj } = this.dependencias;
    const reabiertos = await reaperturas(cabida, reparto.aplicaciones, await reloj.hoy(operador));
    await aplicaciones.agregar(
      reparto.aplicaciones.map(({ cargoId, montoCentavos }) => {
        const minima = fechaMinimaDeAplicacion([abono, cargos.find(({ id }) => id === cargoId)!]);
        const desde = reabiertos.get(cargoId);
        const fecha = desde !== undefined && desde > minima ? desde : minima;
        return { abonoId: abono.id, cargoId, clienteId: abono.clienteId, montoCentavos, fecha };
      }),
    );
    const [primero] = cargos;
    if (reparto.aplicaciones.length > 0 && primero!.documentoId) {
      await this.dependencias.libro.marcar(operador, primero!.documentoId, true);
    }
    return avisoDeSaldoLibre(etiquetaDe(abono), reparto.saldoLibreCentavos);
  }

  private conSaldo(cargos: readonly DocumentoPorCobrar[]) {
    const { consultas } = this.dependencias;
    return unoPorUno(cargos, async ({ id }) => ({
      id,
      saldoCentavos: (await consultas.buscar(id))?.saldoCentavos ?? 0,
    }));
  }

  /**
   * El cargo que corrige la nota y los demás del mismo documento del libro (una factura puede tener dos: el que llegó al
   * registrarla y los ingresados desde «sin auxiliar»), del más antiguo al más nuevo.
   */
  private async cargosDelAbono(abono: DocumentoPorCobrar): Promise<DocumentoPorCobrar[]> {
    if (abono.clase !== 'abono' || abono.documentoAfectadoId === null) return [];
    const { documentos } = this.dependencias;
    const corregido = await documentos.buscarPorId(abono.documentoAfectadoId, true);
    if (!corregido || corregido.clase !== 'cargo') return [];
    const todos = corregido.documentoId
      ? await documentos.buscarTodosPorDocumentoDeLibro(corregido.documentoId)
      : [corregido];
    return todos.filter(({ clase, estado }) => clase === 'cargo' && estado === 'vigente');
  }
}
