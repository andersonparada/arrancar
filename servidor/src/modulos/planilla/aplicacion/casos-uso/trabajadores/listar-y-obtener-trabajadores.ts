import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { FichaDeTrabajador, TrabajadorDto, VistaDelTrabajador } from '../../dto/trabajador.dto.js';
import { proyectarTrabajador } from '../../proyector-de-trabajadores.js';
import type { FiltroDeTrabajadores } from '../../puertos/consultas-de-trabajadores.js';
import { fichaDe, type DependenciasDeTrabajadores } from './dependencias-de-trabajadores.js';

export class ListarTrabajadores {
  constructor(private readonly dependencias: Pick<DependenciasDeTrabajadores, 'unidadDeTrabajo' | 'consultas'>) {}

  /** Los trabajadores que el usuario ve (por localidad y grupo de pago), ordenados por nombre, con la cuenta enmascarada si no tiene el permiso. */
  ejecutar(
    operador: Operador,
    { filtro, vista }: { filtro: FiltroDeTrabajadores; vista: VistaDelTrabajador },
  ): Promise<TrabajadorDto[]> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () =>
      (await consultas.listar(filtro)).map((trabajador) => proyectarTrabajador(trabajador, vista)),
    );
  }
}

export class ObtenerTrabajador {
  constructor(
    private readonly dependencias: Pick<
      DependenciasDeTrabajadores,
      'unidadDeTrabajo' | 'consultas' | 'reloj' | 'cifras' | 'politica' | 'uso'
    >,
  ) {}

  /**
   * La ficha con sus relaciones, condiciones y avisos; sin montos ni cuenta completa si no tiene los permisos.
   * @throws RecursoNoEncontrado si no existe o el usuario no lo ve.
   */
  ejecutar(
    operador: Operador,
    { trabajadorId, vista }: { trabajadorId: string; vista: VistaDelTrabajador },
  ): Promise<FichaDeTrabajador> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, () =>
      fichaDe(this.dependencias, operador, { trabajadorId, vista }),
    );
  }
}
