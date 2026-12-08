import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { CajaParaAsignarDto } from '../../dto/accesos-a-cajas.dto.js';
import type { DependenciasDeAccesos } from '../../apoyo/accesos-a-cajas/dependencias-de-accesos.js';
import { CasoDeUsoConFuncion, exento } from '../../guardia-de-funciones.js';

type Dependencias = Pick<DependenciasDeAccesos, 'guardia' | 'consultas' | 'asignaciones'>;

/** Todas las cajas de la empresa (también inactivas) con los usuarios que tienen acceso. */
export class ListarCajasParaAsignar extends CasoDeUsoConFuncion<void, CajaParaAsignarDto[]> {
  readonly requisito = exento('Solo lee; no cambia nada');

  constructor(private readonly dependencias: Dependencias) {
    super(dependencias.guardia);
  }

  /** El operador debe ser el «para asignar»: solo así la base deja leer las que no tiene asignadas. */
  protected async correr(_operador: Operador): Promise<CajaParaAsignarDto[]> {
    const { consultas, asignaciones } = this.dependencias;
    const [cajas, accesos] = await Promise.all([consultas.listar(), asignaciones.todas()]);
    return cajas.map(({ id, nombre, clase, localidadNombre, activa }) => ({
      id,
      clase,
      nombre,
      localidadNombre,
      activa,
      usuarioIds: accesos.filter((a) => a.cajaId === id).map((a) => a.usuarioId),
    }));
  }
}
