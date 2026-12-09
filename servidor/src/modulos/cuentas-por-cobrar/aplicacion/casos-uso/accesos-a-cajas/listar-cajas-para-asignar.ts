import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { CajaParaAsignarDto } from '../../dto/accesos-a-cajas.dto.js';
import type { DependenciasDeAccesos } from './dependencias-de-accesos.js';

type Dependencias = Pick<DependenciasDeAccesos, 'unidadDeTrabajo' | 'consultas' | 'asignaciones'>;

/** Todas las cajas de la empresa (también inactivas) con los usuarios que tienen acceso. */
export class ListarCajasParaAsignar {
  constructor(private readonly dependencias: Dependencias) {}

  /** El operador debe ser el «para asignar»: solo así la base deja leer las que no tiene asignadas. */
  ejecutar(operador: Operador): Promise<CajaParaAsignarDto[]> {
    const { unidadDeTrabajo, consultas, asignaciones } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const [cajas, accesos] = await Promise.all([consultas.listar(), asignaciones.todas()]);
      return cajas.map(({ id, nombre, clase, localidadNombre, activa }) => ({
        id,
        clase,
        nombre,
        localidadNombre,
        activa,
        usuarioIds: accesos.filter((a) => a.cajaId === id).map((a) => a.usuarioId),
      }));
    });
  }
}
