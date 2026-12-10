import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { exigirFechaNoFutura } from '../../../dominio/fecha-no-futura.js';
import { exigirQuePuedanEntrar } from '../../../dominio/pertenencia-a-lote.js';
import type { LoteDto, SolicitudDeAnimalesEnLote } from '../../dto/lote.dto.js';
import { animalesPedidos } from './animales-del-lote.js';
import { loteExistente, type DependenciasDeLotes } from './dependencias-de-lotes.js';

interface Entrada {
  loteId: string;
  solicitud: SolicitudDeAnimalesEnLote;
}

export class AgregarAlLote {
  constructor(private readonly dependencias: DependenciasDeLotes) {}

  /**
   * Mete animales al lote desde `fecha`; si venían de otro lote, salen de él un día antes.
   * @throws RecursoNoEncontrado si el lote o algún animal no existe o no se ve.
   * @throws LoteCerrado, EspecieDistintaDelLote, AnimalDadoDeBaja, AnimalDeOtraFincaQueElLote, CambioSinEfecto,
   *   FechaFutura o FechaAnteriorALaVigente si no cumple las reglas.
   */
  ejecutar(operador: Operador, { loteId, solicitud }: Entrada): Promise<LoteDto> {
    const { unidadDeTrabajo, repositorio, consultas, pertenencias, reloj } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      exigirFechaNoFutura(solicitud.fecha, await reloj.hoy(operador), 'Fecha de entrada al lote');
      const lote = await loteExistente(repositorio, loteId);
      const animales = await animalesPedidos(pertenencias, solicitud.animalIds);
      exigirQuePuedanEntrar(lote, animales, solicitud.fecha);
      await pertenencias.agregar(
        animales.map((animal) => animal.id),
        { loteId, fecha: solicitud.fecha },
      );
      return consultas.obtener(loteId);
    });
  }
}
