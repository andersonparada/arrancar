import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { ErrorEsperado } from '../../../../core/compartido/dominio/errores.js';
import type { PesajeRegistradoDto, SolicitudDePesajesEnSerie } from '../../dto/pesaje.dto.js';
import type { DependenciasDePesajes } from './dependencias-de-pesajes.js';
import { RegistradorDePesaje } from './registrador-de-pesaje.js';

export class RegistrarPesajes {
  private readonly registrador: RegistradorDePesaje;

  constructor(private readonly dependencias: DependenciasDePesajes) {
    this.registrador = new RegistradorDePesaje(dependencias);
  }

  /**
   * Registra la serie de una jornada (la manga) en una sola transacción: se guardan todos o ninguno. Cada fila tiene
   * su propia clave de captura, así que reenviar la serie completa tras una caída no duplica los que ya se guardaron.
   * Si una fila falla, el mensaje dice cuál.
   * @throws Lo mismo que `RegistrarPesaje`, con el número de la fila al inicio del mensaje.
   */
  ejecutar(operador: Operador, solicitud: SolicitudDePesajesEnSerie): Promise<PesajeRegistradoDto[]> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const registrados: PesajeRegistradoDto[] = [];
      for (const [indice, fila] of solicitud.pesajes.entries())
        registrados.push(await this.registrarFila(operador, { ...fila, jornadaId: solicitud.jornadaId }, indice + 1));
      return registrados;
    });
  }

  private async registrarFila(
    operador: Operador,
    solicitud: Parameters<RegistradorDePesaje['registrar']>[1],
    numero: number,
  ): Promise<PesajeRegistradoDto> {
    try {
      return await this.registrador.registrar(operador, solicitud);
    } catch (error) {
      if (error instanceof ErrorEsperado) error.message = `Pesaje ${numero} de la serie: ${error.message}`;
      throw error;
    }
  }
}
