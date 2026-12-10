import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { exigirFechaNoFutura } from '../../../dominio/fecha-no-futura.js';
import { exigirQuePuedanSalir } from '../../../dominio/pertenencia-a-lote.js';
import type { LoteDto, SolicitudDeAnimalesEnLote } from '../../dto/lote.dto.js';
import { animalesPedidos } from './animales-del-lote.js';
import { loteExistente, type DependenciasDeLotes } from './dependencias-de-lotes.js';

interface Salida {
  loteId: string;
  solicitud: SolicitudDeAnimalesEnLote;
}

export class SacarDelLote {
  constructor(private readonly dependencias: DependenciasDeLotes) {}

  /**
   * Saca animales del lote: su pertenencia termina el día anterior a `fecha`.
   * @throws RecursoNoEncontrado si el lote o algún animal no existe o no se ve.
   * @throws AnimalNoEstaEnElLote, FechaFutura o FechaAnteriorALaVigente si no cumple las reglas.
   */
  ejecutar(operador: Operador, { loteId, solicitud }: Salida): Promise<LoteDto> {
    const { unidadDeTrabajo, repositorio, consultas, pertenencias, reloj } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      exigirFechaNoFutura(solicitud.fecha, await reloj.hoy(operador), 'Fecha de salida del lote');
      await loteExistente(repositorio, loteId);
      const animales = await animalesPedidos(pertenencias, solicitud.animalIds);
      exigirQuePuedanSalir(loteId, animales, solicitud.fecha);
      await pertenencias.sacar(
        animales.map((animal) => animal.id),
        solicitud.fecha,
      );
      return consultas.obtener(loteId);
    });
  }
}
