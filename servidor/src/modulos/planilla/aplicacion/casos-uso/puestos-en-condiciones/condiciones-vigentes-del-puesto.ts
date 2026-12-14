import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { VistaDelTrabajador } from '../../dto/trabajador.dto.js';
import { proyectarMontosDeCondicion } from '../../proyector-de-trabajadores.js';
import type { CondicionDelPuesto } from '../../puertos/consultas-de-trabajadores.js';
import type { DependenciasDeTrabajadores } from '../trabajadores/dependencias-de-trabajadores.js';

export class CondicionesVigentesDelPuesto {
  constructor(
    private readonly dependencias: Pick<DependenciasDeTrabajadores, 'unidadDeTrabajo' | 'consultas' | 'reloj'>,
  ) {}

  /**
   * Las condiciones vigentes (hoy, o en la fecha dada) que usan el puesto y que el usuario ve, para decidir a cuáles
   * aplicarle el puesto. Las no ajustadas vienen marcadas por la condición (`ajustada = false`); el usuario decide.
   */
  ejecutar(
    operador: Operador,
    { puestoId, fecha, vista }: { puestoId: string; fecha?: string; vista: VistaDelTrabajador },
  ): Promise<CondicionDelPuesto[]> {
    const { unidadDeTrabajo, consultas, reloj } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const vigentes = await consultas.condicionesVigentesDelPuesto(puestoId, fecha ?? (await reloj.hoy(operador)));
      return vigentes.map((item) => ({ ...item, condicion: proyectarMontosDeCondicion(item.condicion, vista) }));
    });
  }
}
