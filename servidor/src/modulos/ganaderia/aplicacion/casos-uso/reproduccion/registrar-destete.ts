import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { Animal } from '../../../dominio/animal.js';
import { categoriaAlDestetar } from '../../../dominio/destete.js';
import { AnimalDadoDeBaja } from '../../../dominio/errores-de-lotes.js';
import { exigirDentroDeLaVida } from '../../../dominio/vida-del-animal.js';
import { Pesaje } from '../../../dominio/pesaje.js';
import type { FichaDeAnimalDto } from '../../dto/animal.dto.js';
import type { SolicitudDeDestete } from '../../dto/reproduccion.dto.js';
import { PesajeYaRegistrado } from '../../errores-de-pesajes.js';
import { animalExistente } from '../animales/dependencias-de-animales.js';
import { ReclasificarAnimal } from '../animales/reclasificar-animal.js';
import type { DependenciasDelHato } from './dependencias-de-reproduccion.js';

export class RegistrarDestete {
  private readonly reclasificar: ReclasificarAnimal;

  constructor(private readonly dependencias: DependenciasDelHato) {
    this.reclasificar = new ReclasificarAnimal(dependencias.hato);
  }

  /**
   * Desteta a una cría: la reclasifica a `destete_hembra` o `destete_macho` (motivo `destete`, con el mismo propósito)
   * y, si se pesa, deja el peso como pesaje «al destete». Todo en la misma transacción.
   * @throws RecursoNoEncontrado si el animal no existe o no se ve.
   * @throws AnimalDadoDeBaja, EventoFueraDeLaVida, FechaFutura o DesteteNoCorresponde si no cumple las reglas.
   * @throws FechaAnteriorALaVigente si la fecha no es posterior al inicio de su categoría actual.
   * @throws PesajeInvalido o PesajeYaRegistrado si el peso no sirve o el animal ya tiene pesaje ese día.
   */
  ejecutar(operador: Operador, animalId: string, solicitud: SolicitudDeDestete): Promise<FichaDeAnimalDto> {
    const { unidadDeTrabajo, animales } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const animal = await animalExistente(animales, animalId);
      const { proposito, estado, fechaDeAlta } = animal.instantanea();
      if (estado !== 'en_hato') throw new AnimalDadoDeBaja('El animal ya salió del hato: no se desteta.');
      exigirDentroDeLaVida(solicitud.fecha, { fechaDeAlta }, 'El destete');
      const categoria = categoriaAlDestetar(animal.instantanea());
      const ficha = await this.reclasificar.ejecutar(operador, {
        animalId,
        solicitud: { categoria, proposito, fecha: solicitud.fecha, motivo: 'destete' },
      });
      await this.pesarAlDestete(operador, animal, solicitud);
      return ficha;
    });
  }

  private async pesarAlDestete(operador: Operador, animal: Animal, solicitud: SolicitudDeDestete): Promise<void> {
    if (solicitud.pesoKg === null) return;
    const { fecha, pesoKg, metodoDelPeso: metodo } = solicitud;
    const datos = { fecha, pesoKg, metodo, condicionCorporal: null, jornadaId: null, claveDeCaptura: null };
    const pesaje = Pesaje.registrar(Identificador.desde(operador.empresaId), animal.id.valor, {
      ...datos,
      esAlDestete: true,
    });
    if (!(await this.dependencias.hato.pesajes.agregar(pesaje)))
      throw new PesajeYaRegistrado(`El animal ya tiene un pesaje el ${fecha}: corríjalo en vez de pesarlo al destete.`);
  }
}
