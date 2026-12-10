import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { AplicacionRegistradaDto, SolicitudDeAplicacion } from '../../dto/aplicacion-sanitaria.dto.js';
import type { DependenciasDeSanidad } from './dependencias-de-sanidad.js';
import { RegistradorDeAplicacion } from './registrador-de-aplicacion.js';

export class RegistrarAplicacion {
  private readonly registrador: RegistradorDeAplicacion;

  constructor(private readonly dependencias: DependenciasDeSanidad) {
    this.registrador = new RegistradorDeAplicacion(dependencias);
  }

  /**
   * Registra la aplicación de un producto a un animal, con sus retiros de leche y de carne (los días del producto, o
   * los de la etiqueta si se dan). Con `claveDeCaptura`, repetir la misma solicitud devuelve la aplicación ya creada
   * (`repetido`) y no duplica nada; la misma clave con otro contenido es un conflicto.
   * @throws RecursoNoEncontrado si el animal, el producto o la jornada no existen o el operador no los ve.
   * @throws AplicacionInvalida, FechaFutura, EventoFueraDeLaVida, AnimalDadoDeBaja o ProductoSanitarioInactivo.
   * @throws JornadaCerrada o JornadaInvalida si la jornada no admite la aplicación.
   * @throws ClaveDeCapturaReutilizada si la clave ya creó otra aplicación.
   */
  ejecutar(operador: Operador, solicitud: SolicitudDeAplicacion): Promise<AplicacionRegistradaDto> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, () => this.registrador.registrar(operador, solicitud));
  }
}
