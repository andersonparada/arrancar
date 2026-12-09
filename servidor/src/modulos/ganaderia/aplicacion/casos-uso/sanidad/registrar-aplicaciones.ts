import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { ErrorEsperado } from '../../../../core/compartido/dominio/errores.js';
import type {
  AplicacionRegistradaDto,
  SolicitudDeAplicacion,
  SolicitudDeAplicacionesEnSerie,
} from '../../dto/aplicacion-sanitaria.dto.js';
import type { DependenciasDeSanidad } from './dependencias-de-sanidad.js';
import { RegistradorDeAplicacion } from './registrador-de-aplicacion.js';

export class RegistrarAplicaciones {
  private readonly registrador: RegistradorDeAplicacion;

  constructor(private readonly dependencias: DependenciasDeSanidad) {
    this.registrador = new RegistradorDeAplicacion(dependencias);
  }

  /**
   * Registra la serie de una jornada (la manga, o «todo el lote») en una sola transacción: se guardan todas o ninguna.
   * Cada fila tiene su propia clave de captura, así que reenviar la serie completa tras una caída no duplica las que ya
   * se guardaron. Si una fila falla, el mensaje dice cuál.
   * @throws Lo mismo que `RegistrarAplicacion`, con el número de la fila al inicio del mensaje.
   */
  ejecutar(operador: Operador, solicitud: SolicitudDeAplicacionesEnSerie): Promise<AplicacionRegistradaDto[]> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const registradas: AplicacionRegistradaDto[] = [];
      for (const [indice, fila] of solicitud.aplicaciones.entries())
        registradas.push(await this.registrarFila(operador, { ...fila, jornadaId: solicitud.jornadaId }, indice + 1));
      return registradas;
    });
  }

  private async registrarFila(
    operador: Operador,
    solicitud: SolicitudDeAplicacion,
    numero: number,
  ): Promise<AplicacionRegistradaDto> {
    try {
      return await this.registrador.registrar(operador, solicitud);
    } catch (error) {
      if (error instanceof ErrorEsperado) error.message = `Aplicación ${numero} de la serie: ${error.message}`;
      throw error;
    }
  }
}
