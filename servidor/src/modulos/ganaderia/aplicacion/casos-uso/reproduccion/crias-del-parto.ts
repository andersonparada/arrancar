import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { Animal, type AnimalNuevo } from '../../../dominio/animal.js';
import { categoriaDeAlta } from '../../../dominio/categoria-propuesta.js';
import type { Especie } from '../../../dominio/especies.js';
import { PartoInvalido } from '../../../dominio/errores-de-reproduccion.js';
import { Pesaje } from '../../../dominio/pesaje.js';
import { PROPIEDAD_PROPIA, type DatosDePropiedad } from '../../../dominio/propiedad.js';
import type { CriaDelPartoDto, CriaSolicitada } from '../../dto/reproduccion.dto.js';
import type { DependenciasDeAnimales } from '../animales/dependencias-de-animales.js';
import { publicarAltaDeAnimal } from '../animales/eventos-de-animales.js';
import { abrirHistoriaDeAlta } from '../animales/historia-de-alta.js';
import { ponerEnLoteAlDarDeAlta } from '../animales/poner-en-lote-al-alta.js';
import { umbralesDeLaEspecie } from '../animales/referencias-del-animal.js';

/** Lo que se sabe del parto para crear a sus crías. */
/** Lo que no se conoce de una cría al nacer. */
const CRIA_SIN_DATOS_ADICIONALES = {
  diio: null,
  razaId: null,
  detalleDeRaza: null,
  registroGenealogico: null,
  observaciones: null,
  nacimientoEstimado: false,
  detalleDeOrigen: null,
} as const;

interface DatosDeUnaCria {
  parto: PartoParaCriar;
  solicitada: CriaSolicitada;
  propiedad: DatosDePropiedad;
}

export interface PartoParaCriar {
  partoId: string;
  madre: Animal;
  fecha: string;
  /** La de la madre, o mular si es de yegua con burro o de burra con caballo. */
  especie: Especie;
  padre: { padreId: string | null; padreExterno: string | null };
  crias: readonly CriaSolicitada[];
}

/**
 * Crea una fila de animal por cada cría viva del parto, dentro de la unidad de trabajo del parto: nace en la finca de la
 * madre, con su especie (salvo la mula), su propiedad y su lote, con la categoría que propone el dominio y el
 * propósito `cria`. Sin arete (se arete días o semanas después) salvo que se dé. Cada alta se publica como evento.
 */
export class CriadorDeAnimales {
  constructor(private readonly hato: DependenciasDeAnimales) {}

  /**
   * @throws AnimalInvalido, AreteInvalido o PesajeInvalido si los datos de una cría no cumplen las reglas.
   * @throws PartoInvalido si el dominio no puede proponer la categoría de la cría.
   * @throws RecursoDuplicado si el arete de una cría ya existe en el hato.
   */
  async crear(operador: Operador, parto: PartoParaCriar): Promise<CriaDelPartoDto[]> {
    const propiedad = await this.propiedadDeLaMadre(parto.madre);
    const creadas: CriaDelPartoDto[] = [];
    for (const solicitada of parto.crias) creadas.push(await this.crearUna(operador, { parto, solicitada, propiedad }));
    return creadas;
  }

  private async crearUna(operador: Operador, datos: DatosDeUnaCria): Promise<CriaDelPartoDto> {
    const { parto, solicitada, propiedad } = datos;
    const { repositorio } = this.hato;
    const nuevo = await this.armar(operador, datos);
    const animal = Animal.crear(Identificador.desde(operador.empresaId), nuevo);
    await repositorio.agregar(animal, { partoId: parto.partoId });
    await abrirHistoriaDeAlta(this.hato, { animal, propiedad, fierro: { fierroId: null, fierroAjeno: null } });
    await this.ponerEnElLoteDeLaMadre(parto.madre, animal);
    const pesoKg = await this.pesarAlNacer(operador, animal, solicitada.pesoAlNacerKg);
    await publicarAltaDeAnimal(this.hato, operador, { animal, pesoKg, partoId: parto.partoId });
    const { id, arete, nombre, sexo, categoria } = animal.instantanea();
    return { id: id.valor, arete, nombre, sexo, categoria };
  }

  private async armar(operador: Operador, { parto, solicitada, propiedad }: DatosDeUnaCria): Promise<AnimalNuevo> {
    const { id, localidadId, parcelaId } = parto.madre.instantanea();
    const { especie } = parto;
    const base = { especie, sexo: solicitada.sexo, castrado: false, proposito: 'cria' as const };
    const umbrales = await umbralesDeLaEspecie(this.hato.configuracion, operador, especie);
    const categoria = categoriaDeAlta({ ...base, fechaDeNacimiento: parto.fecha, hoy: parto.fecha }, umbrales);
    if (categoria === null) throw new PartoInvalido('El sistema no sabe la categoría de las crías de esta especie.');
    return {
      ...base,
      ...parto.padre,
      arete: solicitada.arete,
      ...CRIA_SIN_DATOS_ADICIONALES,
      nombre: solicitada.nombre,
      madreId: id.valor,
      fechaDeNacimiento: parto.fecha,
      fechaDeAlta: parto.fecha,
      categoria,
      localidadId,
      parcelaId,
      propiedad: propiedad.propiedad,
      origen: 'nacimiento',
    };
  }

  /** La cría nace de la propiedad de su madre: de la empresa, de un tercero o en sociedad, con el mismo porcentaje. */
  private async propiedadDeLaMadre(madre: Animal): Promise<DatosDePropiedad> {
    const vigente = await this.hato.historiales.propiedadVigente(madre.id.valor);
    if (vigente === null) return PROPIEDAD_PROPIA;
    const { propiedad, propietarioId, propietario, porcentajePropio } = vigente;
    return { propiedad, propietarioId, propietario, porcentajePropio };
  }

  /** La cría entra al lote de su madre, si la madre estaba en uno ese día y es de su especie. */
  private async ponerEnElLoteDeLaMadre(madre: Animal, cria: Animal): Promise<void> {
    if (cria.instantanea().especie !== madre.instantanea().especie) return;
    const [deLaMadre] = await this.hato.pertenencias.animalesParaLote([madre.id.valor]);
    if (!deLaMadre?.loteId || deLaMadre.desdeEnLote === null) return;
    if (deLaMadre.desdeEnLote > cria.instantanea().fechaDeAlta) return;
    await ponerEnLoteAlDarDeAlta(this.hato, { animal: cria, loteId: deLaMadre.loteId });
  }

  /** El peso al nacer, si se dio, es el primer pesaje de la cría (método estimado: nadie la pesó en báscula). */
  private async pesarAlNacer(operador: Operador, cria: Animal, pesoKg: string | null): Promise<string | null> {
    if (pesoKg === null) return null;
    const { id, fechaDeAlta: fecha } = cria.instantanea();
    const datos = {
      fecha,
      pesoKg,
      metodo: 'estimado' as const,
      condicionCorporal: null,
      jornadaId: null,
      claveDeCaptura: null,
    };
    await this.hato.pesajes.agregar(Pesaje.registrar(Identificador.desde(operador.empresaId), id.valor, datos));
    return pesoKg;
  }
}
