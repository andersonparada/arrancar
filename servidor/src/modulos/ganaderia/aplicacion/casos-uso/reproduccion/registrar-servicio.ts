import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { exigirPadreMacho } from '../../../dominio/reglas-del-animal.js';
import { Servicio } from '../../../dominio/servicio.js';
import type { ServicioRegistradoDto, SolicitudDeServicio } from '../../dto/reproduccion.dto.js';
import { ClaveDeCapturaReutilizada } from '../../errores-de-pesajes.js';
import { animalExistente } from '../animales/dependencias-de-animales.js';
import type { DependenciasDeReproduccion } from './dependencias-de-reproduccion.js';
import { idDelReintento, prepararEventoDeHembra } from './preparar-evento-de-hembra.js';

export class RegistrarServicio {
  constructor(private readonly dependencias: DependenciasDeReproduccion) {}

  /**
   * Registra el servicio de una hembra. Con `claveDeCaptura`, repetir la misma solicitud devuelve el servicio ya creado
   * (`repetido`) y no duplica nada; la misma clave con otro contenido es un conflicto.
   * @throws RecursoNoEncontrado si la hembra, el toro o la jornada no existen o el operador no los ve.
   * @throws ServicioInvalido, FechaFutura, EventoFueraDeLaVida, EventoSoloParaHembras, EspecieSinReproduccion,
   *   AnimalDadoDeBaja o PadreNoEsMacho si no cumple las reglas.
   * @throws JornadaCerrada o JornadaInvalida si la jornada no admite el servicio.
   * @throws ClaveDeCapturaReutilizada si la clave ya creó otro servicio.
   */
  ejecutar(operador: Operador, solicitud: SolicitudDeServicio): Promise<ServicioRegistradoDto> {
    const { unidadDeTrabajo, servicios, consultasDeServicios, animales } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await animalExistente(animales, solicitud.hembraId);
      const previo = await this.reintento(operador, solicitud);
      if (previo) return { servicio: await consultasDeServicios.obtener(previo), repetido: true };
      await prepararEventoDeHembra(this.dependencias, operador, { ...solicitud, nombre: 'El servicio' });
      await this.exigirToro(solicitud.toroId);
      const servicio = Servicio.registrar(Identificador.desde(operador.empresaId), solicitud.hembraId, solicitud);
      if (!(await servicios.agregar(servicio))) return this.alChocar(operador, solicitud);
      return { servicio: await consultasDeServicios.obtener(servicio.id.valor), repetido: false };
    });
  }

  private async reintento(operador: Operador, solicitud: SolicitudDeServicio): Promise<string | null> {
    if (solicitud.claveDeCaptura === null) return null;
    const guardado = await this.dependencias.servicios.buscarPorClave(solicitud.claveDeCaptura);
    if (!guardado) return null;
    const { servicio, registradoPor } = guardado;
    return idDelReintento(
      { id: servicio.id.valor, registradoPor, coincide: servicio.coincideCon(solicitud) },
      operador.usuarioId,
    );
  }

  /** No se guardó porque la misma clave la ganó otra solicitud a la vez. */
  private async alChocar(operador: Operador, solicitud: SolicitudDeServicio): Promise<ServicioRegistradoDto> {
    const previo = await this.reintento(operador, solicitud);
    if (!previo) throw new ClaveDeCapturaReutilizada();
    return { servicio: await this.dependencias.consultasDeServicios.obtener(previo), repetido: true };
  }

  /** El toro propio se lee por su repositorio (existan o no en otra finca, el error es el mismo) y debe ser macho. */
  private async exigirToro(toroId: string | null): Promise<void> {
    if (toroId === null) return;
    const toro = await animalExistente(this.dependencias.animales, toroId);
    exigirPadreMacho(toro.instantanea().sexo);
  }
}
