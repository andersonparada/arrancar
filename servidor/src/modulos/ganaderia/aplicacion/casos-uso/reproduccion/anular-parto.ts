import { sumarDias } from '../../../../core/calendario/dominio/fecha-iso.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import {
  CamadaDestetada,
  CriasDelPartoNoVisibles,
  PartoConCriasConHistoria,
} from '../../../dominio/errores-de-reproduccion.js';
import type { Lactancia } from '../../../dominio/lactancia.js';
import type { Parto } from '../../../dominio/parto.js';
import type { PartoDto, SolicitudDeAnulacionDeParto } from '../../dto/reproduccion.dto.js';
import { animalExistente } from '../animales/dependencias-de-animales.js';
import { publicarAltaAnuladaDeParto } from '../animales/eventos-de-animales.js';
import { animalConHistoria } from '../animales/historia-del-animal.js';
import { AnuladorDeCamada } from './anular-camada.js';
import { partoExistente, type DependenciasDeCamada } from './dependencias-de-reproduccion.js';

interface CriasDelParto {
  partoId: string;
  criasIds: string[];
}

interface Anulacion {
  partoId: string;
  solicitud: SolicitudDeAnulacionDeParto;
}

export class AnularParto {
  private readonly camada: AnuladorDeCamada;

  constructor(private readonly dependencias: DependenciasDeCamada) {
    this.camada = new AnuladorDeCamada(dependencias);
  }

  /**
   * Anula un parto. El de una cerda anula la entrada de su camada al lote; los demás eliminan a sus crías (solo si no tienen otros eventos que su peso al nacer) y la lactancia que abrió, y reabre la
   * que ese parto había cerrado.
   * Queda en la auditoría el parto con sus crías y su lactancia (`anular`, recurso permanente) y, además, una entrada
   * `eliminar` por cría bajo `ganaderia.animales`. Todo en la misma transacción.
   * @throws RecursoNoEncontrado si el parto no existe o no se ve.
   * @throws PeriodoCerradoEnGanaderia si la fecha del parto cae dentro del cierre de Ganadería.
   * @throws CambioSinEfecto si ya estaba anulado; MotivoMuyCorto si el motivo no sirve.
   * @throws CriasDelPartoNoVisibles si alguna cría no se ve (p. ej. está en otra finca).
   * @throws PartoConCriasConHistoria si alguna cría ya tiene historia (eventos, traslados, otra categoría).
   * @throws CamadaDestetada si la camada tiene un destete vigente.
   * @throws LoteFueraDeLaVista, LoteCerrado, AnteriorAUnTraslado o SaldoDeLoteInsuficiente (camada).
   */
  ejecutar(operador: Operador, { partoId, solicitud }: Anulacion): Promise<PartoDto> {
    const { unidadDeTrabajo, partos, consultasDePartos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      // El parto se bloquea antes que los lotes y se lee ya bloqueado: otra anulación pudo ganar.
      await partos.bloquear(partoId);
      const parto = await partoExistente(partos, partoId);
      const anterior = await consultasDePartos.obtener(partoId);
      await this.dependencias.hato.cierre.exigirAbierto(anterior.fecha);
      await this.exigirSinDestete(partoId);
      const anulacion = { por: operador.usuarioId, en: new Date(), motivo: solicitud.motivo };
      parto.anular(anulacion);
      if (anterior.loteDeCriasId !== null) await this.camada.anular(operador, parto, anulacion);
      const criasIds = await partos.criasDelParto(partoId);
      this.exigirTodasLasCrias(parto, criasIds);
      await this.exigirCriasSinHistoria(criasIds);
      await partos.guardar(parto);
      await this.deshacer(operador, parto, { anterior, criasIds });
      return consultasDePartos.obtener(partoId);
    });
  }

  private async exigirSinDestete(partoId: string): Promise<void> {
    if (await this.dependencias.destetes.vigenteDelParto(partoId))
      throw new CamadaDestetada('Anule antes el destete de esta camada.');
  }

  /** Quita lo que el parto dejó (su lactancia y sus crías) y lo deja escrito en la auditoría. */
  private async deshacer(
    operador: Operador,
    parto: Parto,
    { anterior, criasIds }: { anterior: PartoDto; criasIds: string[] },
  ): Promise<void> {
    const { lactancias, auditoria } = this.dependencias;
    const partoId = parto.id.valor;
    const lactancia = await lactancias.eliminarDelParto(partoId);
    const lactanciaReabierta = await this.reabrirLaAnterior(parto, lactancia);
    await this.eliminarCrias(operador, { partoId, criasIds });
    const { motivoDeAnulacion: motivo } = parto.instantanea();
    const completo = { ...anterior, criasIds, lactancia, lactanciaReabierta };
    await auditoria.registrar({ ...this.registro(parto), accion: 'anular', anterior: completo, motivo });
  }

  /**
   * Si el parto abrió una lactancia, cerró la anterior el día antes: al anularlo la anterior recibe el cierre de la borrada
   * (abierta, secada o terminada por un parto posterior), para no traslaparse ni perder un secado.
   */
  private async reabrirLaAnterior(parto: Parto, borrada: Lactancia | null): Promise<Lactancia | null> {
    if (!borrada) return null;
    const { madreId, fecha } = parto.instantanea();
    return this.dependencias.lactancias.reabrirLaCerradaEl(madreId, sumarDias(fecha, -1), borrada);
  }

  private registro(parto: Parto) {
    return { recurso: 'ganaderia.reproduccion', registroId: parto.id.valor };
  }

  /** Una cría que ya no se ve (se trasladó a otra finca) no se podría revisar ni borrar: se rechaza. */
  private exigirTodasLasCrias(parto: Parto, criasIds: string[]): void {
    const { criasVivas, loteDeCriasId } = parto.instantanea();
    // Los lechones de una camada son cabezas de un lote: no tienen animales que borrar.
    if (loteDeCriasId === null && criasIds.length !== criasVivas)
      throw new CriasDelPartoNoVisibles('Alguna cría del parto no está a su alcance: no se puede anular el parto.');
  }

  /** Una cría con historia no se borra: sería destruir existencias. Primero hay que darle de baja o deshacer su historia. */
  private async exigirCriasSinHistoria(criasIds: string[]): Promise<void> {
    const { hato } = this.dependencias;
    for (const criaId of criasIds) {
      const cria = await animalExistente(hato.repositorio, criaId);
      if (await animalConHistoria(hato, cria))
        throw new PartoConCriasConHistoria('Una cría del parto ya tiene historia: no se puede anular el parto.');
    }
  }

  private async eliminarCrias(operador: Operador, { partoId, criasIds }: CriasDelParto): Promise<void> {
    const { hato, auditoria } = this.dependencias;
    for (const criaId of criasIds) {
      const cria = await animalExistente(hato.repositorio, criaId);
      const ficha = await hato.consultas.ficha(criaId);
      await hato.repositorio.eliminar(cria);
      await auditoria.registrar({
        recurso: 'ganaderia.animales',
        registroId: criaId,
        accion: 'eliminar',
        anterior: ficha,
      });
      await publicarAltaAnuladaDeParto(hato, operador, { ficha, partoId });
    }
  }
}
