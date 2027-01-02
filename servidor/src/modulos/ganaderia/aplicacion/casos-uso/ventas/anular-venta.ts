import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { VentaConDocumentoLigado } from '../../../dominio/errores-de-salidas.js';
import { VentaDeGanadoAnulada } from '../../../dominio/eventos-de-salidas.js';
import { exigirCabezasALaVista } from '../../../dominio/pares-de-movimientos.js';
import type { Venta } from '../../../dominio/venta.js';
import type { SolicitudDeAnulacion } from '../../dto/compra.dto.js';
import type { FichaDeVentaDto } from '../../dto/venta.dto.js';
import { ventaExistente, type DependenciasDeVentas } from './dependencias-de-ventas.js';
import { publicarVenta } from './eventos-de-ventas.js';
import { fichaDeVenta, fichaDeVentaParaElOperador } from './fichas-de-ventas.js';

interface Anulacion {
  ventaId: string;
  solicitud: SolicitudDeAnulacion;
}

export class AnularVenta {
  constructor(private readonly dependencias: DependenciasDeVentas) {}

  /**
   * Anula una venta registrada por error: anula cada una de sus bajas (los animales vuelven al hato y se reabre lo que
   * cada baja cerró). Queda en la auditoría con la venta y sus bajas (`anular`, recurso permanente), más una entrada
   * `anular` por baja. Una venta con un documento vigente ligado se desliga antes.
   * @throws RecursoNoEncontrado si la venta no existe o no se ve.
   * @throws PeriodoCerradoEnGanaderia si la fecha de la venta cae dentro del cierre de Ganadería.
   * @throws VentaConDocumentoLigado si la venta tiene un documento vigente ligado.
   * @throws LoteFueraDeLaVista si no se ven todas sus bajas.
   * @throws CambioSinEfecto si ya estaba anulada; MotivoMuyCorto si el motivo no sirve.
   */
  ejecutar(operador: Operador, { ventaId, solicitud }: Anulacion): Promise<FichaDeVentaDto> {
    const { unidadDeTrabajo, repositorio, auditoria, cierre, candado } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      // Sin él, ligar a la vez podría devolverla a vigente con sus bajas ya anuladas.
      await candado.tomarExclusivo();
      const venta = await ventaExistente(repositorio, ventaId);
      await cierre.exigirAbierto(venta.instantanea().fecha);
      if (venta.tieneDocumentoVigente())
        throw new VentaConDocumentoLigado('Desligue el documento de la venta antes de anularla.');
      const anterior = await fichaDeVenta(this.dependencias, operador, ventaId);
      const anulacion = { por: operador.usuarioId, en: new Date(), motivo: solicitud.motivo };
      venta.anular(anulacion);
      await repositorio.guardar(venta);
      await this.anularBajas(operador, { venta, anulacion });
      const { motivoDeAnulacion: motivo } = venta.instantanea();
      await auditoria.registrar({
        recurso: 'ganaderia.ventas',
        registroId: ventaId,
        accion: 'anular',
        anterior,
        motivo,
      });
      await publicarVenta(this.dependencias, operador, { venta, evento: VentaDeGanadoAnulada });
      return fichaDeVentaParaElOperador(this.dependencias, operador, ventaId);
    });
  }

  private async anularBajas(
    operador: Operador,
    { venta, anulacion }: { venta: Venta; anulacion: { por: string; en: Date; motivo: string } },
  ): Promise<void> {
    const { repositorioDeBajas, salidas } = this.dependencias;
    const bajas = await repositorioDeBajas.vigentesDeLaVenta(venta.id.valor);
    exigirCabezasALaVista(
      bajas.map((baja) => baja.instantanea()),
      venta.instantanea().cabezas,
    );
    for (const baja of bajas) await salidas.anular(operador, baja, anulacion);
  }
}
