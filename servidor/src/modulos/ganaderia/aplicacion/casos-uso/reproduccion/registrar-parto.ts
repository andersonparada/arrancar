import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { RecursoDuplicado } from '../../../../core/compartido/aplicacion/errores.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { ServicioNoCorresponde } from '../../../dominio/errores-de-reproduccion.js';
import { parametroDeEspecie } from '../../../dominio/parametros-de-especie.js';
import { Parto } from '../../../dominio/parto.js';
import { cuentaComoParto, partoMuyCercano } from '../../../dominio/reglas-del-parto.js';
import { proponerCategoria } from '../../../dominio/categoria-propuesta.js';
import type { Animal } from '../../../dominio/animal.js';
import { ClaveDeCapturaReutilizada } from '../../errores-de-pesajes.js';
import type {
  AvisoDeParto,
  CriaDelPartoDto,
  PartoRegistradoDto,
  SolicitudDeParto,
} from '../../dto/reproduccion.dto.js';
import type { PartoVigente } from '../../puertos/repositorio-de-reproduccion.js';
import { umbralesDeLaEspecie } from '../animales/referencias-del-animal.js';
import { CriadorDeAnimales, type PartoParaCriar } from './crias-del-parto.js';
import { animalExistente } from '../animales/dependencias-de-animales.js';
import { servicioExistente, type DependenciasDelHato } from './dependencias-de-reproduccion.js';
import { especieDeLasCrias } from './especie-de-las-crias.js';
import { abrirLactanciaDelParto } from './lactancia-del-parto.js';
import { idDelReintento, prepararEventoDeHembra } from './preparar-evento-de-hembra.js';

/** La hembra ya tiene un parto vigente ese día (HTTP 409). */
export class PartoYaRegistrado extends RecursoDuplicado {
  override readonly codigo: string = 'parto_ya_registrado';
}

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
    const avisos = await this.revisarContraLosPartosPrevios(operador, madre, solicitud);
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
    const categoriaPropuestaDeLaMadre = await this.categoriaPropuestaDeLaMadre(operador, madre);
    const parto = await consultasDePartos.obtener(partoId);
    return { parto, crias, lactanciaAbierta, categoriaPropuestaDeLaMadre, avisos: [], repetido: true };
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
    const categoriaPropuestaDeLaMadre = await this.categoriaPropuestaDeLaMadre(operador, madre);
    return { crias, lactanciaAbierta, categoriaPropuestaDeLaMadre };
  }

  private armarParto(operador: Operador, madre: Animal, solicitud: SolicitudDeParto): Parto {
    const { crias, ...datos } = solicitud;
    const { especie } = madre.instantanea();
    return Parto.registrar(Identificador.desde(operador.empresaId), { ...datos, criasVivas: crias.length, especie });
  }

  /** El padre de las crías sale del servicio ligado, que debe ser de la madre y no posterior al parto. */
  private async padreDelServicio({ servicioId, madreId, fecha }: SolicitudDeParto) {
    if (servicioId === null) return { padreId: null, padreExterno: null };
    const servicio = (await servicioExistente(this.dependencias.servicios, servicioId)).instantanea();
    if (servicio.hembraId !== madreId || servicio.fecha > fecha)
      throw new ServicioNoCorresponde('El servicio es de otra hembra o es posterior al parto.');
    return { padreId: servicio.toroId, padreExterno: servicio.toroExterno };
  }

  /** Un solo parto vigente por día; uno muy cercano a otro solo se avisa (puede ser un error del anterior). */
  private async revisarContraLosPartosPrevios(
    operador: Operador,
    madre: Animal,
    { madreId, fecha, tipo }: SolicitudDeParto,
  ): Promise<AvisoDeParto[]> {
    const previos = await this.dependencias.partos.vigentesDeLaMadre(madreId);
    if (previos.some((previo) => previo.fecha === fecha))
      throw new PartoYaRegistrado('La hembra ya tiene un parto registrado ese día.');
    const { especie } = madre.instantanea();
    const configurado = await this.dependencias.configuracion.parametro(operador, 'diasMinimosEntrePartos');
    const minimo = parametroDeEspecie('diasMinimosEntrePartos', especie, configurado);
    const cercano = partoMuyCercano(previos, { fecha, tipo }, minimo);
    if (cercano === null) return [];
    const mensaje = `La hembra tiene otro parto el ${cercano}, a menos de ${minimo} días: revise que no sea un error de captura.`;
    return [{ codigo: 'parto_muy_seguido', mensaje }];
  }

  /** La primera vez que pare, el dominio propone `vaca`; no la cambia: el usuario confirma. */
  private async categoriaPropuestaDeLaMadre(operador: Operador, madre: Animal): Promise<string | null> {
    const { id, ...datos } = madre.instantanea();
    const vigentes: PartoVigente[] = await this.dependencias.partos.vigentesDeLaMadre(id.valor);
    const umbrales = await umbralesDeLaEspecie(this.dependencias.configuracion, operador, datos.especie);
    const partos = vigentes.filter((p) => cuentaComoParto(p.tipo)).length;
    const hoy = await this.dependencias.reloj.hoy(operador);
    return proponerCategoria({ ...datos, categoriaActual: datos.categoria, partos, hoy }, umbrales);
  }
}
