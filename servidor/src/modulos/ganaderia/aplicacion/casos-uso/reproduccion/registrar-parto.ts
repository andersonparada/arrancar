import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { EspecieConCamada } from '../../../dominio/errores-de-reproduccion.js';
import { pareCamada } from '../../../dominio/especies.js';
import { Parto } from '../../../dominio/parto.js';
import type { Animal } from '../../../dominio/animal.js';
import { ClaveDeCapturaReutilizada } from '../../errores-de-pesajes.js';
import type { CriaDelPartoDto, PartoRegistradoDto, SolicitudDeParto } from '../../dto/reproduccion.dto.js';
import { CriadorDeAnimales, type PartoParaCriar } from './crias-del-parto.js';
import { animalExistente } from '../animales/dependencias-de-animales.js';
import type { DependenciasDelHato } from './dependencias-de-reproduccion.js';
import {
  categoriaPropuestaDeLaMadre,
  revisarContraLosPartosPrevios,
  servicioDelParto,
} from './reglas-compartidas-del-parto.js';
import { especieDeLasCrias } from './especie-de-las-crias.js';
import { abrirLactanciaDelParto } from './lactancia-del-parto.js';
import { idDelReintento, prepararEventoDeHembra } from './preparar-evento-de-hembra.js';

export { PartoYaRegistrado } from './reglas-compartidas-del-parto.js';

interface ConsecuenciasDelParto {
  madre: Animal;
  parto: Parto;
  padre: PartoParaCriar['padre'];
  especie: PartoParaCriar['especie'];
  solicitud: SolicitudDeParto;
}

export class RegistrarParto {
  private readonly criador: CriadorDeAnimales;

  constructor(private readonly dependencias: DependenciasDelHato) {
    this.criador = new CriadorDeAnimales(dependencias.hato);
  }

  /**
   * Registra el parto de una hembra y crea, en la misma transacción, un animal por cada cría viva (origen `nacimiento`,
   * con la especie, la finca, la propiedad y el lote de la madre, y el padre del servicio ligado). Abre la lactancia de
   * la madre si corresponde, avisa si el parto viene muy seguido del anterior y propone la categoría de la madre.
   * @throws RecursoNoEncontrado si la madre o el servicio no existen o el operador no los ve.
   * @throws PartoInvalido, CriasPorPartoFueraDeRango, ServicioNoCorresponde, FechaFutura, EventoFueraDeLaVida,
   *   EventoSoloParaHembras, EspecieSinReproduccion o AnimalDadoDeBaja si no cumple las reglas.
   * @throws EspecieConCamada si es una cerda (se anota con `RegistrarCamada`).
   * @throws PeriodoCerradoEnGanaderia si la fecha del parto cae dentro del cierre de Ganadería.
   * @throws PartoYaRegistrado si la hembra ya tiene un parto vigente ese día.
   * @throws ClaveDeCapturaReutilizada si la clave ya creó otro parto.
   * Con `claveDeCaptura`, repetir la misma solicitud devuelve el parto ya creado con sus crías (`repetido`).
   */
  ejecutar(operador: Operador, solicitud: SolicitudDeParto): Promise<PartoRegistradoDto> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, () => this.registrar(operador, solicitud));
  }

  private async registrar(operador: Operador, solicitud: SolicitudDeParto): Promise<PartoRegistradoDto> {
    const { partos, consultasDePartos, animales, hato } = this.dependencias;
    const { madreId, fecha } = solicitud;
    const madreVista = await animalExistente(animales, madreId);
    if (pareCamada(madreVista.instantanea().especie))
      throw new EspecieConCamada('Las cerdas paren camadas: anote cuántos nacieron y en qué lote quedan.');
    const previo = await this.reintento(operador, solicitud);
    if (previo) return this.repetir(operador, { madre: madreVista, partoId: previo });
    await hato.cierre.exigirAbierto(fecha);
    const evento = { hembraId: madreId, fecha, jornadaId: null, nombre: 'El parto' };
    const madre = await prepararEventoDeHembra(this.dependencias, operador, evento);
    const padre = await this.padreDelServicio(solicitud);
    const { servicioId, crias } = solicitud;
    const delParto = { madre, servicioId, hayCrias: crias.length > 0 };
    const especie = await especieDeLasCrias(this.dependencias, operador, delParto);
    const parto = this.armarParto(operador, madre, solicitud);
    const avisos = await revisarContraLosPartosPrevios(this.dependencias, operador, { madre, ...solicitud });
    if (!(await partos.agregar(parto))) return this.alChocar(operador, { madre, solicitud });
    const consecuencias = await this.crearConsecuencias(operador, { madre, parto, padre, especie, solicitud });
    const dto = await consultasDePartos.obtener(parto.id.valor);
    return { parto: dto, ...consecuencias, avisos, repetido: false };
  }

  /** El id del parto que ya creó la clave de captura, si es de la misma persona y dice lo mismo; `null` si la clave es nueva. */
  private async reintento(operador: Operador, solicitud: SolicitudDeParto): Promise<string | null> {
    if (solicitud.claveDeCaptura === null) return null;
    const guardado = await this.dependencias.partos.buscarPorClave(solicitud.claveDeCaptura);
    if (!guardado) return null;
    const { parto, registradoPor } = guardado;
    const pedido = { ...solicitud, criasVivas: solicitud.crias.length };
    return idDelReintento(
      { id: parto.id.valor, registradoPor, coincide: parto.coincideCon(pedido) },
      operador.usuarioId,
    );
  }

  /** No se guardó porque la misma clave la ganó otra solicitud a la vez. */
  private async alChocar(
    operador: Operador,
    { madre, solicitud }: { madre: Animal; solicitud: SolicitudDeParto },
  ): Promise<PartoRegistradoDto> {
    const previo = await this.reintento(operador, solicitud);
    if (!previo) throw new ClaveDeCapturaReutilizada();
    return this.repetir(operador, { madre, partoId: previo });
  }

  /** Devuelve lo que ya dejó el parto (sus crías, su lactancia) sin crear nada. */
  private async repetir(
    operador: Operador,
    { madre, partoId }: { madre: Animal; partoId: string },
  ): Promise<PartoRegistradoDto> {
    const { partos, consultasDePartos, lactancias, hato } = this.dependencias;
    const crias: CriaDelPartoDto[] = [];
    for (const id of await partos.criasDelParto(partoId)) {
      const { arete, nombre, sexo, categoria } = await hato.consultas.ficha(id);
      crias.push({ id, arete, nombre, sexo, categoria });
    }
    const lactanciaAbierta = (await lactancias.vigenteDe(madre.id.valor))?.partoId === partoId;
    const parto = await consultasDePartos.obtener(partoId);
    const delParto = { madre, tipo: parto.tipo };
    const propuesta = await categoriaPropuestaDeLaMadre(this.dependencias, operador, delParto);
    return { parto, crias, lactanciaAbierta, categoriaPropuestaDeLaMadre: propuesta, avisos: [], repetido: true };
  }

  /** Las crías, la lactancia de la madre y la categoría que se le propone. */
  private async crearConsecuencias(operador: Operador, de: ConsecuenciasDelParto) {
    const { madre, parto, padre, especie, solicitud } = de;
    const partoId = parto.id.valor;
    const crias = await this.criador.crear(operador, {
      partoId,
      madre,
      fecha: solicitud.fecha,
      padre,
      especie,
      crias: solicitud.crias,
    });
    const lactanciaAbierta = await abrirLactanciaDelParto(this.dependencias.lactancias, {
      madre,
      partoId,
      fecha: solicitud.fecha,
      tipo: solicitud.tipo,
    });
    const delParto = { madre, tipo: solicitud.tipo };
    const propuesta = await categoriaPropuestaDeLaMadre(this.dependencias, operador, delParto);
    return { crias, lactanciaAbierta, categoriaPropuestaDeLaMadre: propuesta };
  }

  private armarParto(operador: Operador, madre: Animal, solicitud: SolicitudDeParto): Parto {
    const { crias, ...datos } = solicitud;
    const { especie } = madre.instantanea();
    return Parto.registrar(Identificador.desde(operador.empresaId), { ...datos, criasVivas: crias.length, especie });
  }

  /** El padre de las crías sale del servicio ligado, que debe ser de la madre y no posterior al parto. */
  private async padreDelServicio(solicitud: SolicitudDeParto) {
    const servicio = await servicioDelParto(this.dependencias, solicitud);
    return { padreId: servicio?.toroId ?? null, padreExterno: servicio?.toroExterno ?? null };
  }
}
