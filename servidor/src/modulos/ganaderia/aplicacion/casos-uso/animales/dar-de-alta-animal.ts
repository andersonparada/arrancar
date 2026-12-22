import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { Animal } from '../../../dominio/animal.js';
import type { AltaDeAnimalDto, AvisoDeAnimal } from '../../dto/animal.dto.js';
import type { SolicitudDeAltaDeAnimal } from '../../dto/solicitudes-de-animal.dto.js';
import type { DependenciasDeAnimales } from './dependencias-de-animales.js';
import type { EnlacesDelAnimal } from '../../puertos/repositorio-animales.js';
import { publicarAltaDeAnimal } from './eventos-de-animales.js';
import { abrirHistoriaDeAlta } from './historia-de-alta.js';
import { registrarPesoAlAlta } from './peso-al-alta.js';
import { ponerEnLoteAlDarDeAlta } from './poner-en-lote-al-alta.js';
import { PrepararAltaDeAnimal } from './preparar-alta-de-animal.js';

/** Lo que deja un alta: el animal creado y lo que conviene avisar. */
export interface AltaRegistrada {
  animalId: string;
  avisos: AvisoDeAnimal[];
}

export class DarDeAltaAnimal {
  private readonly preparar: PrepararAltaDeAnimal;

  constructor(private readonly dependencias: DependenciasDeAnimales) {
    this.preparar = new PrepararAltaDeAnimal(dependencias);
  }

  /**
   * Da de alta un animal (inventario inicial u otra alta; ganado ajeno si su propiedad no es propia) con su primera
   * categoría, su ubicación, su propiedad y su fierro, y publica el evento del alta.
   * @throws AnimalInvalido, AreteObligatorio, AreteInvalido, DiioInvalido, FechaFutura o CategoriaObligatoria si no cumple las reglas.
   * @throws PeriodoCerradoEnGanaderia si la fecha de alta cae dentro del cierre de Ganadería.
   * @throws EspecieNoHabilitada si la empresa no maneja la especie.
   * @throws PotreroObligatorio si la empresa pide el potrero y no se dio.
   * @throws RecursoNoEncontrado si la finca, el potrero, la raza, la madre, el padre, el fierro, el lote o el tercero no existen o no se ven.
   * @throws LoteCerrado, EspecieDistintaDelLote, AnimalDeOtraFincaQueElLote o FechaAnteriorALaVigente si no puede entrar al lote.
   * @throws RecursoDuplicado si el arete o el DIIO ya existen en el hato de la empresa.
   */
  async ejecutar(operador: Operador, solicitud: SolicitudDeAltaDeAnimal): Promise<AltaDeAnimalDto> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const { animalId, avisos } = await this.registrar(operador, solicitud);
      return { animal: await consultas.ficha(animalId), avisos };
    });
  }

  /**
   * Lo mismo que `ejecutar` sin armar la ficha: para la importación desde Excel, que no la usa y repite el alta
   * miles de veces, y para el alta por compra, que pasa su `compraId` en `enlaces`. Corre dentro de la unidad de trabajo del llamador.
   */
  async registrar(
    operador: Operador,
    solicitud: SolicitudDeAltaDeAnimal,
    enlaces: EnlacesDelAnimal = {},
  ): Promise<AltaRegistrada> {
    const { repositorio, cierre } = this.dependencias;
    await cierre.exigirAbierto(solicitud.fechaDeAlta);
    const { nuevo, propiedad, avisos } = await this.preparar.ejecutar(operador, solicitud);
    const animal = Animal.crear(Identificador.desde(operador.empresaId), nuevo);
    await repositorio.agregar(animal, enlaces);
    await abrirHistoriaDeAlta(this.dependencias, { animal, propiedad, fierro: solicitud });
    if (solicitud.loteId) await ponerEnLoteAlDarDeAlta(this.dependencias, { animal, loteId: solicitud.loteId });
    const pesoKg = await registrarPesoAlAlta(this.dependencias, { operador, animal, solicitud });
    await publicarAltaDeAnimal(this.dependencias, operador, { animal, pesoKg, ...enlaces });
    const avisoDelDiio = await this.avisarDelDiio(animal.instantanea().diio);
    return { animalId: animal.id.valor, avisos: [...avisos, ...avisoDelDiio] };
  }

  /** Un DIIO que ya tuvo otro animal de la empresa (que salió del hato) no impide el alta: se avisa y se ofrece abrirlo. */
  private async avisarDelDiio(diio: string | null): Promise<AvisoDeAnimal[]> {
    if (diio === null) return [];
    const anteriores = await this.dependencias.consultas.animalesAnterioresConDiio(diio);
    if (anteriores.length === 0) return [];
    const mensaje = 'Ese DIIO ya perteneció a otro animal de la empresa que salió del hato.';
    return [{ codigo: 'diio_ya_existio', mensaje, animalesAnteriores: anteriores }];
  }
}
