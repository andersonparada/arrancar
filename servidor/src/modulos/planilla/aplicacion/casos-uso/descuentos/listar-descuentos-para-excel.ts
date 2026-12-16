import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { DescuentoDto } from '../../dto/descuento.dto.js';
import type { ConsultasDeDescuentos } from '../../puertos/puertos-de-descuentos.js';

export type DescuentoParaExcel = DescuentoDto & { trabajadorNombre: string };

/** Lo que listar para Excel necesita además de las consultas: los nombres de las personas. */
export interface DependenciasDeListadoParaExcel {
  unidadDeTrabajo: UnidadDeTrabajo;
  consultas: ConsultasDeDescuentos;
  personas: { listar(): Promise<Array<{ id: string; nombre: string }>> };
}

export class ListarDescuentosParaExcel {
  constructor(private readonly dependencias: DependenciasDeListadoParaExcel) {}

  /** Todos los descuentos que el usuario ve, con el nombre de la persona; la ruta ya exigió ver montos y embargos. */
  ejecutar(operador: Operador): Promise<DescuentoParaExcel[]> {
    const { unidadDeTrabajo, consultas, personas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const nombres = new Map((await personas.listar()).map((persona) => [persona.id, persona.nombre]));
      return (await consultas.listar({})).map((descuento) => ({
        ...descuento,
        trabajadorNombre: nombres.get(descuento.trabajadorId) ?? '',
      }));
    });
  }
}
