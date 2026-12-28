import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Animal } from '../../../dominio/animal.js';
import { AnimalConHistoria } from '../../../dominio/errores-de-animales.js';
import { exigirFechaNoFutura } from '../../../dominio/fecha-no-futura.js';
import { exigirEspecieConAnimales, exigirEspecieUsable } from '../../../dominio/habilitacion-de-especies.js';
import { CategoriaNoCorresponde } from '../../../dominio/reglas-del-animal.js';
import type { FichaDeAnimalDto } from '../../dto/animal.dto.js';
import type { SolicitudDeEdicionDeAnimal } from '../../dto/solicitudes-de-animal.dto.js';
import { animalExistente, type DependenciasDeAnimales } from './dependencias-de-animales.js';
import { publicarAltaAnulada, publicarAltaDeAnimal } from './eventos-de-animales.js';
import { exigirReferenciasDelAnimal } from './referencias-del-animal.js';

interface CambioDeAnimal {
  animalId: string;
  solicitud: SolicitudDeEdicionDeAnimal;
}

/** Lo que fija la categoría y el movimiento del hato: cambiarlo se audita como corrección (§6.2). */
const CAMPOS_QUE_FIJAN_LA_CATEGORIA = [
  'sexo',
  'especie',
  'castrado',
  'fechaDeNacimiento',
  'fechaDeAlta',
  'madreId',
  'padreId',
] as const;

const cambiaLoQueFijaLaCategoria = (anterior: FichaDeAnimalDto, solicitud: SolicitudDeEdicionDeAnimal): boolean =>
  CAMPOS_QUE_FIJAN_LA_CATEGORIA.some((campo) => anterior[campo] !== solicitud[campo]);

/** La madre y el padre se revisan si cambian (el animal puede estar en una finca y su madre en otra) o si cambia su especie. */
const referenciasQueCambiaron = (solicitud: SolicitudDeEdicionDeAnimal, anterior: FichaDeAnimalDto) => {
  const todas = solicitud.especie !== anterior.especie;
  return {
    razaId: solicitud.razaId,
    madreId: !todas && solicitud.madreId === anterior.madreId ? null : solicitud.madreId,
    padreId: !todas && solicitud.padreId === anterior.padreId ? null : solicitud.padreId,
  };
};

export class EditarAnimal {
  constructor(private readonly dependencias: DependenciasDeAnimales) {}

  /**
   * Corrige los datos del animal (no su arete ni su DIIO). Lo que fija la categoría deja la auditoría `corregir` con
   * cómo estaba; si deja a la categoría sin sentido, `categoria` la corrige en el mismo paso.
   * @throws RecursoNoEncontrado si no existe, o si la raza, la madre o el padre no existen o no se ven.
   * @throws PeriodoCerradoEnGanaderia si cambia lo que fija la categoría de un animal con alta dentro del cierre.
   * @throws AnimalInvalido, FechaFutura, EspecieNoHabilitada, CategoriaNoCorresponde o AnimalConHistoria si no cumple las reglas.
   */
  ejecutar(operador: Operador, { animalId, solicitud }: CambioDeAnimal): Promise<FichaDeAnimalDto> {
    const { unidadDeTrabajo, repositorio, consultas, auditoria, cierre } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const animal = await animalExistente(repositorio, animalId);
      const anterior = await consultas.ficha(animalId);
      if (cambiaLoQueFijaLaCategoria(anterior, solicitud))
        await cierre.exigirAbierto(anterior.fechaDeAlta, solicitud.fechaDeAlta);
      await this.revisar(operador, solicitud, anterior);
      const { categoria, ...datos } = solicitud;
      animal.cambiarDatos(datos);
      await this.cuadrarCategoria(animal, categoria);
      const pesoAlAlta = await this.alinearAlta(animalId, anterior, solicitud);
      await repositorio.guardar(animal);
      if (cambiaLoQueFijaLaCategoria(anterior, solicitud))
        await auditoria.registrar({
          recurso: 'ganaderia.animales',
          registroId: animalId,
          accion: 'corregir',
          anterior,
        });
      await this.corregirAltaPublicada(operador, { animal, anterior, pesoKg: pesoAlAlta });
      return consultas.ficha(animalId);
    });
  }

  /** Con otra fecha de alta, la historia que nació con el alta y el peso del alta se mueven con ella. */
  private async alinearAlta(
    animalId: string,
    anterior: FichaDeAnimalDto,
    solicitud: SolicitudDeEdicionDeAnimal,
  ): Promise<string | null> {
    if (solicitud.fechaDeAlta === anterior.fechaDeAlta) return null;
    await this.dependencias.historiales.alinearAlta(animalId, solicitud.fechaDeAlta);
    return this.dependencias.pesajes.moverPesoDelAlta(animalId, {
      desde: anterior.fechaDeAlta,
      hasta: solicitud.fechaDeAlta,
    });
  }

  /** Si cambió lo que dijo el evento de alta, lo compensa y publica el alta corregida con su peso. */
  private async corregirAltaPublicada(
    operador: Operador,
    { animal, anterior, pesoKg }: { animal: Animal; anterior: FichaDeAnimalDto; pesoKg: string | null },
  ): Promise<void> {
    const { especie, categoria, fechaDeAlta } = animal.instantanea();
    if (especie === anterior.especie && categoria === anterior.categoria && fechaDeAlta === anterior.fechaDeAlta)
      return;
    await publicarAltaAnulada(this.dependencias, operador, anterior);
    await publicarAltaDeAnimal(this.dependencias, operador, { animal, pesoKg });
  }

  private async revisar(
    operador: Operador,
    solicitud: SolicitudDeEdicionDeAnimal,
    anterior: FichaDeAnimalDto,
  ): Promise<void> {
    const { reloj, configuracion } = this.dependencias;
    const hoy = await reloj.hoy(operador);
    exigirFechaNoFutura(solicitud.fechaDeAlta, hoy, 'Fecha de alta');
    exigirFechaNoFutura(solicitud.fechaDeNacimiento, hoy, 'Fecha de nacimiento');
    if (solicitud.especie !== anterior.especie) {
      exigirEspecieUsable(solicitud.especie, await configuracion.especiesHabilitadas(operador));
      exigirEspecieConAnimales(solicitud.especie);
    }
    await exigirReferenciasDelAnimal(
      this.dependencias,
      referenciasQueCambiaron(solicitud, anterior),
      solicitud.especie,
    );
    await this.exigirSinHistoria(solicitud, anterior);
  }

  private async exigirSinHistoria(solicitud: SolicitudDeEdicionDeAnimal, anterior: FichaDeAnimalDto): Promise<void> {
    const { historiales, pesajes } = this.dependencias;
    const cambiaAlta = solicitud.fechaDeAlta !== anterior.fechaDeAlta;
    const cambiaClase = solicitud.especie !== anterior.especie || solicitud.sexo !== anterior.sexo;
    if ((cambiaAlta || cambiaClase) && (await historiales.tieneHistoriaPosteriorAlAlta(anterior.id)))
      throw new AnimalConHistoria(
        'Con historia posterior al alta ya no se puede cambiar la fecha de alta, el sexo ni la especie.',
      );
    if (cambiaAlta && (await pesajes.contarDelAnimal(anterior.id, anterior.fechaDeAlta)).fueraDelAlta > 0)
      throw new AnimalConHistoria('Con pesajes de otro día ya no se puede cambiar la fecha de alta.');
  }

  /** Si cambiar el sexo o la especie deja a la categoría sin sentido, la corrige con la que se eligió. */
  private async cuadrarCategoria(animal: Animal, categoria: string | null): Promise<void> {
    if (animal.categoriaSigueSiendoValida()) return;
    if (categoria === null)
      throw new CategoriaNoCorresponde(
        'Al cambiar el sexo o la especie, elija también la categoría que le corresponde.',
      );
    animal.reclasificar(categoria, animal.instantanea().proposito);
    await this.dependencias.historiales.corregirCategoriaVigente(animal.id.valor, categoria);
  }
}
