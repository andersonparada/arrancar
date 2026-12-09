import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { LactanciaNoAbierta } from '../../../dominio/errores-de-reproduccion.js';
import { exigirSecadoPosteriorAlInicio, type Lactancia } from '../../../dominio/lactancia.js';
import type { SolicitudDeSecado } from '../../dto/reproduccion.dto.js';
import type { DependenciasDeReproduccion } from './dependencias-de-reproduccion.js';
import { prepararEventoDeHembra } from './preparar-evento-de-hembra.js';

export class RegistrarSecado {
  constructor(private readonly dependencias: DependenciasDeReproduccion) {}

  /**
   * Seca a la hembra: cierra su lactancia abierta en la fecha dada (motivo `secado`).
   * @throws RecursoNoEncontrado si el animal no existe o no se ve.
   * @throws FechaFutura, EventoFueraDeLaVida, EventoSoloParaHembras, EspecieSinReproduccion o AnimalDadoDeBaja si no
   *   cumple las reglas.
   * @throws LactanciaNoAbierta si la hembra no tiene una lactancia abierta.
   * @throws SecadoInvalido si la fecha es anterior al inicio de la lactancia.
   */
  ejecutar(operador: Operador, hembraId: string, solicitud: SolicitudDeSecado): Promise<Lactancia> {
    const { unidadDeTrabajo, lactancias } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const { fecha } = solicitud;
      await prepararEventoDeHembra(this.dependencias, operador, {
        hembraId,
        fecha,
        jornadaId: null,
        nombre: 'El secado',
      });
      const vigente = await lactancias.vigenteDe(hembraId);
      if (vigente === null) throw new LactanciaNoAbierta('La hembra no tiene una lactancia abierta que secar.');
      exigirSecadoPosteriorAlInicio(vigente, fecha);
      await lactancias.cerrar(vigente.id, { hasta: fecha, motivo: 'secado' });
      return { ...vigente, hasta: fecha, motivoDeCierre: 'secado' };
    });
  }
}
