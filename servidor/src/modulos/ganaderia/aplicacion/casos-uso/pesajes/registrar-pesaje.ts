import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { PesajeRegistradoDto, SolicitudDePesaje } from '../../dto/pesaje.dto.js';
import type { DependenciasDePesajes } from './dependencias-de-pesajes.js';
import { RegistradorDePesaje } from './registrador-de-pesaje.js';

export class RegistrarPesaje {
  private readonly registrador: RegistradorDePesaje;

  constructor(private readonly dependencias: DependenciasDePesajes) {
    this.registrador = new RegistradorDePesaje(dependencias);
  }

  /**
   * Registra el pesaje de un animal. Con `claveDeCaptura`, repetir la misma solicitud devuelve el pesaje ya creado
   * (`repetido`) y no duplica nada; la misma clave con otro contenido es un conflicto.
   * @throws RecursoNoEncontrado si el animal o la jornada no existen o el operador no los ve.
   * @throws PesajeInvalido, FechaFutura, EventoFueraDeLaVida o AnimalDadoDeBaja si no cumple las reglas.
   * @throws JornadaCerrada o JornadaInvalida si la jornada no admite el pesaje.
   * @throws PesajeYaRegistrado o ClaveDeCapturaReutilizada si choca con otro pesaje.
   */
  ejecutar(operador: Operador, solicitud: SolicitudDePesaje): Promise<PesajeRegistradoDto> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, () => this.registrador.registrar(operador, solicitud));
  }
}
