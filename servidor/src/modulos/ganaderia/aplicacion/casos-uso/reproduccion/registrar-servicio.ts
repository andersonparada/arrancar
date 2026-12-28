import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { Animal } from '../../../dominio/animal.js';
import { exigirPadreDeLaMadre } from '../../../dominio/cruces.js';
import { exigirPadreMacho } from '../../../dominio/reglas-del-animal.js';
import { estabaLactando } from '../../../dominio/camada.js';
import { pareCamada } from '../../../dominio/especies.js';
import { exigirOtroCelo, Servicio } from '../../../dominio/servicio.js';
import type { AvisoDeServicio, ServicioRegistradoDto, SolicitudDeServicio } from '../../dto/reproduccion.dto.js';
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
   *   AnimalDadoDeBaja, PadreNoEsMacho o PadresDeOtraEspecie si no cumple las reglas.
   * @throws JornadaCerrada o JornadaInvalida si la jornada no admite el servicio.
   * @throws MismoCelo si es una cerda con otro servicio a 5 días o menos y no se dijo que es otro celo (`otroCelo`).
   * @throws ClaveDeCapturaReutilizada si la clave ya creó otro servicio.
   */
  ejecutar(operador: Operador, solicitud: SolicitudDeServicio): Promise<ServicioRegistradoDto> {
    const { unidadDeTrabajo, servicios, consultasDeServicios, animales } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await animalExistente(animales, solicitud.hembraId);
      const previo = await this.reintento(operador, solicitud);
      if (previo) return { servicio: await consultasDeServicios.obtener(previo), avisos: [], repetido: true };
      const evento = { ...solicitud, nombre: 'El servicio' };
      const hembra = await prepararEventoDeHembra(this.dependencias, operador, evento);
      await this.exigirToro(solicitud.toroId, hembra);
      await this.exigirQueNoSeaElMismoCelo(hembra, solicitud);
      const { otroCelo, ...datos } = solicitud;
      const servicio = Servicio.registrar(Identificador.desde(operador.empresaId), solicitud.hembraId, datos);
      if (!(await servicios.agregar(servicio))) return this.alChocar(operador, solicitud);
      const avisos = await this.avisos(hembra, solicitud.fecha);
      return { servicio: await consultasDeServicios.obtener(servicio.id.valor), avisos, repetido: false };
    });
  }

  private async exigirQueNoSeaElMismoCelo(hembra: Animal, solicitud: SolicitudDeServicio): Promise<void> {
    if (solicitud.otroCelo || !pareCamada(hembra.instantanea().especie)) return;
    exigirOtroCelo(await this.dependencias.servicios.fechasDeLaHembra(solicitud.hembraId), solicitud.fecha);
  }

  /** Servir a la cerda que aún cría solo se avisa. */
  private async avisos(hembra: Animal, fecha: string): Promise<AvisoDeServicio[]> {
    if (!pareCamada(hembra.instantanea().especie)) return [];
    const { consultasDePartos, destetes } = this.dependencias;
    const destetados = (await destetes.deLaMadre(hembra.id.valor)).filter((d) => d.estado === 'vigente');
    const partos = (await consultasDePartos.deLaMadre(hembra.id.valor)).filter((p) => p.estado === 'vigente');
    const camadas = partos.map((parto) => ({
      ...parto,
      destetado: destetados.find((d) => d.partoId === parto.id)?.fecha ?? null,
    }));
    if (!estabaLactando(camadas, fecha)) return [];
    return [
      { codigo: 'cerda_lactando', mensaje: 'La cerda aún cría su camada: revise si ya falta anotar el destete.' },
    ];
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
    const servicio = await this.dependencias.consultasDeServicios.obtener(previo);
    return { servicio, avisos: [], repetido: true };
  }

  /**
   * El padre propio se lee por su repositorio (exista o no en otra finca, el error es el mismo) y debe ser un macho que
   * pueda servir a la hembra.
   */
  private async exigirToro(toroId: string | null, hembra: Animal): Promise<void> {
    if (toroId === null) return;
    const toro = await animalExistente(this.dependencias.animales, toroId);
    const { sexo, especie } = toro.instantanea();
    exigirPadreMacho(sexo);
    exigirPadreDeLaMadre(hembra.instantanea().especie, especie);
  }
}
