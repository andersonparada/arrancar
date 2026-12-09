import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { CambioSinEfecto } from '../../../dominio/errores-de-animales.js';
import { exigirFechaNoFutura } from '../../../dominio/fecha-no-futura.js';
import type { FichaDeAnimalDto } from '../../dto/animal.dto.js';
import type { SolicitudDeCambioDeIdentificacion } from '../../dto/solicitudes-de-animal.dto.js';
import { animalExistente, type DependenciasDeAnimales } from './dependencias-de-animales.js';

interface CambioDeIdentificacion {
  animalId: string;
  solicitud: SolicitudDeCambioDeIdentificacion;
}

export class CambiarIdentificacion {
  constructor(private readonly dependencias: DependenciasDeAnimales) {}

  /**
   * Reemplaza el arete o el DIIO del animal (se perdió, se reareteó): queda en el historial de cambios y en la
   * auditoría `corregir` con la identificación anterior.
   * @throws RecursoNoEncontrado si el animal no existe o no se ve.
   * @throws AreteObligatorio, AreteInvalido, DiioInvalido, FechaFutura o CambioSinEfecto si no cumple las reglas.
   * @throws RecursoDuplicado si el nuevo valor ya lo tiene otro animal en el hato de la empresa.
   */
  ejecutar(operador: Operador, { animalId, solicitud }: CambioDeIdentificacion): Promise<FichaDeAnimalDto> {
    const { unidadDeTrabajo, repositorio, historiales, consultas, auditoria, reloj } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      exigirFechaNoFutura(solicitud.fecha, await reloj.hoy(operador), 'Fecha del cambio');
      const animal = await animalExistente(repositorio, animalId);
      const { arete, diio } = animal.instantanea();
      animal.cambiarIdentificacion({ arete, diio, [solicitud.campo]: solicitud.nuevo });
      const anterior = solicitud.campo === 'arete' ? arete : diio;
      const nuevo = animal.instantanea()[solicitud.campo];
      if (nuevo === anterior) throw new CambioSinEfecto('El nuevo valor es igual al actual.');
      await repositorio.guardar(animal);
      await historiales.agregarCambioDeIdentificacion(animalId, { ...solicitud, anterior, nuevo });
      await auditoria.registrar({
        recurso: 'ganaderia.animales',
        registroId: animalId,
        accion: 'corregir',
        anterior: { arete, diio },
        motivo: solicitud.motivo,
      });
      return consultas.ficha(animalId);
    });
  }
}
