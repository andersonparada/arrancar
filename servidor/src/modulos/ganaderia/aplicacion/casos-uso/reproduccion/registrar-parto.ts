import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { RecursoDuplicado } from '../../../../core/compartido/aplicacion/errores.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { ServicioNoCorresponde } from '../../../dominio/errores-de-reproduccion.js';
import { parametroDeEspecie } from '../../../dominio/parametros-de-especie.js';
import { Parto } from '../../../dominio/parto.js';
import { cuentaComoParto, partoMuyCercano } from '../../../dominio/reglas-del-parto.js';
import { proponerCategoria } from '../../../dominio/categoria-propuesta.js';
import type { Animal } from '../../../dominio/animal.js';
import type { AvisoDeParto, PartoRegistradoDto, SolicitudDeParto } from '../../dto/reproduccion.dto.js';
import type { PartoVigente } from '../../puertos/repositorio-de-reproduccion.js';
import { umbralesDeLaEspecie } from '../animales/referencias-del-animal.js';
import { CriadorDeAnimales, type PartoParaCriar } from './crias-del-parto.js';
import { servicioExistente, type DependenciasDelHato } from './dependencias-de-reproduccion.js';
import { abrirLactanciaDelParto } from './lactancia-del-parto.js';
import { prepararEventoDeHembra } from './preparar-evento-de-hembra.js';

/** La hembra ya tiene un parto vigente ese día (HTTP 409). */
export class PartoYaRegistrado extends RecursoDuplicado {
  override readonly codigo: string = 'parto_ya_registrado';
}

interface ConsecuenciasDelParto {
  madre: Animal;
  parto: Parto;
  padre: PartoParaCriar['padre'];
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
   * @throws PartoYaRegistrado si la hembra ya tiene un parto vigente ese día.
   */
  ejecutar(operador: Operador, solicitud: SolicitudDeParto): Promise<PartoRegistradoDto> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, () => this.registrar(operador, solicitud));
  }

  private async registrar(operador: Operador, solicitud: SolicitudDeParto): Promise<PartoRegistradoDto> {
    const { partos, consultasDePartos } = this.dependencias;
    const { madreId, fecha } = solicitud;
    const evento = { hembraId: madreId, fecha, jornadaId: null, nombre: 'El parto' };
    const madre = await prepararEventoDeHembra(this.dependencias, operador, evento);
    const padre = await this.padreDelServicio(solicitud);
    const parto = this.armarParto(operador, madre, solicitud);
    const avisos = await this.revisarContraLosPartosPrevios(operador, madre, solicitud);
    await partos.agregar(parto);
    const consecuencias = await this.crearConsecuencias(operador, { madre, parto, padre, solicitud });
    return { parto: await consultasDePartos.obtener(parto.id.valor), ...consecuencias, avisos };
  }

  /** Las crías, la lactancia de la madre y la categoría que se le propone. */
  private async crearConsecuencias(operador: Operador, de: ConsecuenciasDelParto) {
    const { madre, parto, padre, solicitud } = de;
    const partoId = parto.id.valor;
    const crias = await this.criador.crear(operador, {
      partoId,
      madre,
      fecha: solicitud.fecha,
      padre,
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
