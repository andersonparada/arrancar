import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { CriasDelPartoNoVisibles, PartoConCriasConHistoria } from '../../../dominio/errores-de-reproduccion.js';
import type { Parto } from '../../../dominio/parto.js';
import type { PartoDto, SolicitudDeAnulacionDeParto } from '../../dto/reproduccion.dto.js';
import { animalExistente } from '../animales/dependencias-de-animales.js';
import { publicarAltaAnulada } from '../animales/eventos-de-animales.js';
import { animalConHistoria } from '../animales/historia-del-animal.js';
import { partoExistente, type DependenciasDelHato } from './dependencias-de-reproduccion.js';

interface Anulacion {
  partoId: string;
  solicitud: SolicitudDeAnulacionDeParto;
}

export class AnularParto {
  constructor(private readonly dependencias: DependenciasDelHato) {}

  /**
   * Anula un parto: elimina a sus crías (solo si no tienen otros eventos que su peso al nacer) y la lactancia que abrió.
   * Queda en la auditoría el parto con sus crías y su lactancia (`anular`, recurso permanente) y, además, una entrada
   * `eliminar` por cría bajo `ganaderia.animales`. Todo en la misma transacción.
   * @throws RecursoNoEncontrado si el parto no existe o no se ve.
   * @throws CambioSinEfecto si ya estaba anulado; MotivoMuyCorto si el motivo no sirve.
   * @throws CriasDelPartoNoVisibles si alguna cría no se ve (p. ej. está en otra finca).
   * @throws PartoConCriasConHistoria si alguna cría ya tiene historia (eventos, traslados, otra categoría).
   */
  ejecutar(operador: Operador, { partoId, solicitud }: Anulacion): Promise<PartoDto> {
    const { unidadDeTrabajo, partos, consultasDePartos, auditoria, lactancias } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const parto = await partoExistente(partos, partoId);
      const anterior = await consultasDePartos.obtener(partoId);
      parto.anular({ por: operador.usuarioId, en: new Date(), motivo: solicitud.motivo });
      const criasIds = await partos.criasDelParto(partoId);
      this.exigirTodasLasCrias(parto, criasIds);
      await this.exigirCriasSinHistoria(criasIds);
      await partos.guardar(parto);
      const lactancia = await lactancias.eliminarDelParto(partoId);
      await this.eliminarCrias(operador, criasIds);
      const { motivoDeAnulacion: motivo } = parto.instantanea();
      const completo = { ...anterior, criasIds, lactancia };
      await auditoria.registrar({
        ...this.registro(parto),
        accion: 'anular',
        anterior: completo,
        motivo,
      });
      return consultasDePartos.obtener(partoId);
    });
  }

  private registro(parto: Parto) {
    return { recurso: 'ganaderia.reproduccion', registroId: parto.id.valor };
  }

  /** Una cría que ya no se ve (se trasladó a otra finca) no se podría revisar ni borrar: se rechaza. */
  private exigirTodasLasCrias(parto: Parto, criasIds: string[]): void {
    if (criasIds.length !== parto.instantanea().criasVivas)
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

  private async eliminarCrias(operador: Operador, criasIds: string[]): Promise<void> {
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
      await publicarAltaAnulada(hato, operador, ficha);
    }
  }
}
