import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { AnulacionDeRegistro } from '../../../dominio/anulacion-de-registro.js';
import { LoteFueraDeLaVista, SaldoDeLoteInsuficiente } from '../../../dominio/errores-de-movimientos.js';
import type { MovimientoDeLote, PropiedadesDeMovimiento } from '../../../dominio/movimiento-de-lote.js';
import type { Parto } from '../../../dominio/parto.js';
import { animalExistente } from '../animales/dependencias-de-animales.js';
import { aDto, lotesBloqueados, vigentes } from '../movimientos-de-lote/libro-del-lote.js';
import { exigirQueSePuedanAnular } from '../movimientos-de-lote/revision-de-anulacion.js';
import type { DependenciasDeCamada } from './dependencias-de-reproduccion.js';
import { camadaAnulada, datosDelEventoDeCamada } from './eventos-de-camada.js';

/** Las muertes y los descartes de lechones que habría que anular para que la camada vuelva a estar completa. */
function muertesDesde(libro: readonly PropiedadesDeMovimiento[], fecha: string): string {
  return libro
    .filter((m) => (m.tipo === 'muerte' || m.tipo === 'descarte') && m.categoria === 'lechon' && m.fecha >= fecha)
    .map((m) => `${m.fecha} (${m.cabezas})`)
    .join(', ');
}

/** Lo que se hace con el libro del lote al anular un parto con camada. */
export class AnuladorDeCamada {
  constructor(private readonly dependencias: DependenciasDeCamada) {}

  /**
   * Anula la entrada de los lechones del parto (ya bloqueado) y deja en la auditoría la fila como estaba.
   * @throws LoteFueraDeLaVista si el operador no ve el nacimiento completo: nunca quedan lechones sueltos en el libro.
   * @throws LoteCerrado, PeriodoCerradoEnGanaderia, AnteriorAUnTraslado o SaldoDeLoteInsuficiente (diciendo qué
   *   muertes anular antes).
   */
  async anular(operador: Operador, parto: Parto, anulacion: AnulacionDeRegistro): Promise<void> {
    const { loteId } = (await this.nacimiento(parto)).instantanea();
    const [lote] = await lotesBloqueados(this.dependencias, [loteId]);
    lote!.exigirAbierto();
    const nacimiento = await this.nacimiento(parto);
    await this.dependencias.hato.cierre.exigirAbierto(nacimiento.instantanea().fecha);
    await this.exigirQueSigan(nacimiento);
    await this.guardar(operador, parto, { nacimiento, anulacion });
  }

  private async nacimiento(parto: Parto): Promise<MovimientoDeLote> {
    const filas = (await this.dependencias.movimientos.delParto(parto.id.valor)).filter(
      (m) => m.instantanea().tipo === 'nacimiento',
    );
    const [unico] = filas;
    if (filas.length !== 1 || unico!.instantanea().cabezas !== parto.instantanea().criasVivas)
      throw new LoteFueraDeLaVista();
    return unico!;
  }

  private async exigirQueSigan(nacimiento: MovimientoDeLote): Promise<void> {
    try {
      await exigirQueSePuedanAnular(this.dependencias, [nacimiento]);
    } catch (error) {
      if (!(error instanceof SaldoDeLoteInsuficiente)) throw error;
      const { loteId, fecha } = nacimiento.instantanea();
      const muertes = muertesDesde(vigentes(await this.dependencias.movimientos.delLote(loteId)), fecha);
      if (muertes === '') throw error;
      throw new SaldoDeLoteInsuficiente(
        `Ya no están todos los lechones en el lote. Anule antes las muertes de: ${muertes}.`,
      );
    }
  }

  private async guardar(
    operador: Operador,
    parto: Parto,
    { nacimiento, anulacion }: { nacimiento: MovimientoDeLote; anulacion: AnulacionDeRegistro },
  ): Promise<void> {
    const { movimientos, auditoria, hato, animales } = this.dependencias;
    const anterior = aDto(nacimiento);
    const madre = await animalExistente(animales, parto.instantanea().madreId);
    nacimiento.anular(anulacion);
    await movimientos.guardarAnulacion([nacimiento]);
    await auditoria.registrar({
      recurso: 'ganaderia.lotes',
      registroId: anterior.id,
      accion: 'anular',
      anterior,
      motivo: anulacion.motivo,
    });
    const datos = datosDelEventoDeCamada(operador, { nacimiento: nacimiento.instantanea(), madre });
    await hato.publicadorDeEventos.publicar([camadaAnulada(datos)]);
  }
}
