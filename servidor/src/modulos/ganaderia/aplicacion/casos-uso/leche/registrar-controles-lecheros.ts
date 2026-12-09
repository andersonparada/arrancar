import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { ErrorEsperado } from '../../../../core/compartido/dominio/errores.js';
import type { ControlRegistradoDto, SolicitudDeControl, SolicitudDeControlesEnSerie } from '../../dto/leche.dto.js';
import type { DependenciasDeControles } from './dependencias-de-leche.js';
import { RegistradorDeControl } from './registrador-de-control.js';

export class RegistrarControlesLecheros {
  private readonly registrador: RegistradorDeControl;

  constructor(private readonly dependencias: DependenciasDeControles) {
    this.registrador = new RegistradorDeControl(dependencias);
  }

  /**
   * Registra la serie de una jornada (la hora del control en el corral) en una sola transacción: se guardan todos o
   * ninguno. Cada fila tiene su propia clave de captura, así que reenviar la serie completa tras una caída no duplica
   * los que ya se guardaron. Si una fila falla, el mensaje dice cuál.
   * @throws Lo mismo que `RegistrarControlLechero`, con el número de la fila al inicio del mensaje.
   */
  ejecutar(operador: Operador, solicitud: SolicitudDeControlesEnSerie): Promise<ControlRegistradoDto[]> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const registrados: ControlRegistradoDto[] = [];
      for (const [indice, fila] of solicitud.controles.entries())
        registrados.push(await this.registrarFila(operador, { ...fila, jornadaId: solicitud.jornadaId }, indice + 1));
      return registrados;
    });
  }

  private async registrarFila(
    operador: Operador,
    solicitud: SolicitudDeControl,
    numero: number,
  ): Promise<ControlRegistradoDto> {
    try {
      return await this.registrador.registrar(operador, solicitud);
    } catch (error) {
      if (error instanceof ErrorEsperado) error.message = `Control ${numero} de la serie: ${error.message}`;
      throw error;
    }
  }
}
