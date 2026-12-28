import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { AnulacionDeRegistro } from '../../../dominio/anulacion-de-registro.js';
import type { DesteteDeCamada } from '../../../dominio/destete-de-camada.js';
import { LoteFueraDeLaVista } from '../../../dominio/errores-de-movimientos.js';
import type { MovimientoDeLote } from '../../../dominio/movimiento-de-lote.js';
import type { DesteteDeCamadaDto } from '../../dto/destete-de-camada.dto.js';
import type { SolicitudDeAnulacionDeParto } from '../../dto/reproduccion.dto.js';
import { aDto, lotesBloqueados } from '../movimientos-de-lote/libro-del-lote.js';
import { exigirQueSePuedanAnular } from '../movimientos-de-lote/revision-de-anulacion.js';
import type { DependenciasDeCamada } from './dependencias-de-reproduccion.js';

interface Anulacion {
  desteteId: string;
  solicitud: SolicitudDeAnulacionDeParto;
}

export class AnularDesteteDeCamada {
  constructor(private readonly dependencias: DependenciasDeCamada) {}

  /**
   * Anula un destete de camada y, si movió lechones, las dos filas de su paso. Todo queda en la auditoría.
   * @throws RecursoNoEncontrado si no existe o no se ve.
   * @throws LoteFueraDeLaVista si no se ve el paso completo.
   * @throws CambioSinEfecto, MotivoMuyCorto, LoteCerrado, PeriodoCerradoEnGanaderia, AnteriorAUnTraslado,
   *   SaldoDeLoteInsuficiente o AnulacionSinRetiro.
   */
  ejecutar(operador: Operador, { desteteId, solicitud }: Anulacion): Promise<DesteteDeCamadaDto> {
    const { unidadDeTrabajo, partos, destetes } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const { partoId } = (await this.destete(desteteId)).instantanea();
      await partos.bloquear(partoId);
      // Se vuelve a leer con el parto ya bloqueado: otra anulación pudo ganar.
      const destete = await this.destete(desteteId);
      const anterior = await destetes.obtener(desteteId);
      const anulacion = { por: operador.usuarioId, en: new Date(), motivo: solicitud.motivo };
      destete.anular(anulacion);
      await this.dependencias.hato.cierre.exigirAbierto(anterior.fecha);
      await this.anularElPaso(destete, anulacion);
      await destetes.guardarAnulacion(destete);
      await this.dependencias.auditoria.registrar({
        ...{ recurso: 'ganaderia.reproduccion', registroId: desteteId, accion: 'anular' },
        ...{ anterior, motivo: destete.instantanea().motivoDeAnulacion },
      });
      return destetes.obtener(desteteId);
    });
  }

  private async destete(desteteId: string): Promise<DesteteDeCamada> {
    const destete = await this.dependencias.destetes.buscar(desteteId);
    if (!destete) throw new RecursoNoEncontrado('El destete');
    return destete;
  }

  private async anularElPaso(destete: DesteteDeCamada, anulacion: AnulacionDeRegistro): Promise<void> {
    const { parId } = destete.instantanea();
    if (parId === null) return;
    const vistas = await this.filas(parId);
    const lotes = await lotesBloqueados(
      this.dependencias,
      vistas.map((m) => m.instantanea().loteId),
    );
    lotes.forEach((lote) => lote.exigirAbierto());
    const filas = await this.filas(parId);
    await this.dependencias.hato.cierre.exigirAbierto(...filas.map((m) => m.instantanea().fecha));
    await exigirQueSePuedanAnular(this.dependencias, filas);
    await this.anularFilas(filas, anulacion);
  }

  private async filas(parId: string): Promise<MovimientoDeLote[]> {
    const filas = await this.dependencias.movimientos.delPar(parId);
    if (filas.length !== 2) throw new LoteFueraDeLaVista();
    return filas;
  }

  private async anularFilas(filas: MovimientoDeLote[], anulacion: AnulacionDeRegistro): Promise<void> {
    const { movimientos, auditoria } = this.dependencias;
    const anteriores = filas.map((fila) => aDto(fila));
    filas.forEach((movimiento) => movimiento.anular(anulacion));
    await movimientos.guardarAnulacion(filas);
    for (const anterior of anteriores)
      await auditoria.registrar({
        ...{ recurso: 'ganaderia.lotes', registroId: anterior.id, accion: 'anular' },
        ...{ anterior, motivo: anulacion.motivo },
      });
  }
}
