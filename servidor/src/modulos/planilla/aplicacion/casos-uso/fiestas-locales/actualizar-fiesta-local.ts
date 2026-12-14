import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { auditarEdicion } from '../../auditar-edicion.js';
import { datosDeFiestaLocal } from '../../datos-de-fiesta-local.js';
import type { FiestaLocalDto, SolicitudDeFiestaLocal } from '../../dto/fiesta-local.dto.js';
import {
  exigirLocalidadActiva,
  fiestaLocalExistente,
  type DependenciasDeFiestasLocales,
} from './dependencias-de-fiestas-locales.js';

interface CambioDeFiestaLocal {
  fiestaLocalId: string;
  solicitud: SolicitudDeFiestaLocal;
}

export class ActualizarFiestaLocal {
  constructor(private readonly dependencias: DependenciasDeFiestasLocales) {}

  /**
   * Cambia lo escrito; inactivar o reactivar (`activo`) queda en la auditoría (cambia lo que se paga).
   * @throws RecursoNoEncontrado si no existe o el operador no ve su localidad (ni la nueva, si la cambia).
   * @throws LocalidadInactiva si se pasa a una localidad inactiva.
   */
  ejecutar(operador: Operador, { fiestaLocalId, solicitud }: CambioDeFiestaLocal): Promise<FiestaLocalDto> {
    const { unidadDeTrabajo, repositorio, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const fiestaLocal = await fiestaLocalExistente(repositorio, fiestaLocalId);
      const anterior = await consultas.obtener(fiestaLocalId);
      if (anterior.localidadId !== solicitud.localidadId) {
        await exigirLocalidadActiva(consultas, solicitud.localidadId);
      }
      fiestaLocal.cambiarDatos(datosDeFiestaLocal(solicitud));
      await repositorio.guardar(fiestaLocal);
      const despues = await consultas.obtener(fiestaLocalId);
      await auditarEdicion(this.dependencias.auditoria, {
        recurso: 'planilla.fiestas-locales',
        antes: anterior,
        despues,
      });
      return despues;
    });
  }
}
