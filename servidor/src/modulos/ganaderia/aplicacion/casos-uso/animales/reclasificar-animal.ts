import { sumarDias } from '../../../../core/calendario/dominio/fecha-iso.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { PropiedadesDeAnimal } from '../../../dominio/animal.js';
import { CambioSinEfecto, FechaAnteriorALaVigente } from '../../../dominio/errores-de-animales.js';
import { exigirFechaNoFutura } from '../../../dominio/fecha-no-futura.js';
import { corrigeLaCategoriaDelAlta } from '../../../dominio/historial-de-categorias.js';
import type { FichaDeAnimalDto } from '../../dto/animal.dto.js';
import type { CategoriaDelAnimalDto } from '../../dto/historiales-del-animal.dto.js';
import type { SolicitudDeReclasificacion } from '../../dto/solicitudes-de-animal.dto.js';
import { animalExistente, type DependenciasDeAnimales } from './dependencias-de-animales.js';
import { publicarReclasificacion } from './eventos-de-animales.js';

interface Reclasificacion {
  animalId: string;
  solicitud: SolicitudDeReclasificacion;
}

export class ReclasificarAnimal {
  constructor(private readonly dependencias: DependenciasDeAnimales) {}

  /**
   * Cierra la categoría vigente un día antes de la fecha y abre la nueva (propuesta por el dominio o elegida a mano).
   * Con el parto del mismo día del alta, corrige la del alta sin abrir otra.
   * @throws RecursoNoEncontrado si el animal no existe o no se ve.
   * @throws PeriodoCerradoEnGanaderia si la fecha cae dentro del cierre de Ganadería.
   * @throws CategoriaNoCorresponde, FechaFutura, FechaAnteriorALaVigente o CambioSinEfecto si no cumple las reglas.
   */
  ejecutar(operador: Operador, { animalId, solicitud }: Reclasificacion): Promise<FichaDeAnimalDto> {
    const { unidadDeTrabajo, repositorio, consultas, reloj, cierre } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await cierre.exigirAbierto(solicitud.fecha);
      exigirFechaNoFutura(solicitud.fecha, await reloj.hoy(operador), 'Fecha de la reclasificación');
      const animal = await animalExistente(repositorio, animalId);
      const antes = animal.instantanea();
      const corrige = await this.revisar(animalId, solicitud, antes);
      animal.reclasificar(solicitud.categoria, solicitud.proposito);
      if (corrige) await this.dependencias.historiales.corregirCategoriaVigente(animalId, solicitud.categoria);
      else await this.cambiarLaHistoria(animalId, solicitud);
      await repositorio.guardar(animal);
      const cambio = { fecha: solicitud.fecha, motivo: solicitud.motivo };
      const anterior = { categoriaAnterior: antes.categoria, propositoAnterior: antes.proposito };
      await publicarReclasificacion(this.dependencias, operador, { animal, cambio: { ...cambio, ...anterior } });
      return consultas.ficha(animalId);
    });
  }

  /** @returns Si el cambio corrige la categoría del alta en lugar de abrir otra. */
  private async revisar(
    animalId: string,
    solicitud: SolicitudDeReclasificacion,
    antes: Readonly<PropiedadesDeAnimal>,
  ): Promise<boolean> {
    const vigente = await this.dependencias.historiales.categoriaVigente(animalId);
    const corrige = !!vigente && (await this.corrigeElAlta(animalId, solicitud, vigente));
    if (vigente && solicitud.fecha <= vigente.desde && !corrige)
      throw new FechaAnteriorALaVigente(
        `La fecha debe ser posterior al ${vigente.desde}, cuando empezó la categoría actual.`,
      );
    if (solicitud.categoria === antes.categoria && solicitud.proposito === antes.proposito)
      throw new CambioSinEfecto('El animal ya tiene esa categoría y ese propósito.');
    return corrige;
  }

  private async corrigeElAlta(
    animalId: string,
    pedido: SolicitudDeReclasificacion,
    vigente: CategoriaDelAnimalDto,
  ): Promise<boolean> {
    const partos = await this.dependencias.partos.vigentesDeLaMadre(animalId);
    return corrigeLaCategoriaDelAlta({ vigente, pedido, partos });
  }

  private async cambiarLaHistoria(animalId: string, solicitud: SolicitudDeReclasificacion): Promise<void> {
    const { historiales } = this.dependencias;
    await historiales.cerrarCategoriaVigente(animalId, sumarDias(solicitud.fecha, -1));
    await historiales.abrirCategoria(animalId, { ...solicitud, desde: solicitud.fecha });
  }
}
