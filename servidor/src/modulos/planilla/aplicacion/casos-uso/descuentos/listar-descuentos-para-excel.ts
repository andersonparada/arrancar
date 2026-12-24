import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { DescuentoDto } from '../../dto/descuento.dto.js';
import type { ConsultasDeDescuentos } from '../../puertos/puertos-de-descuentos.js';
import type { OrdenDeEmbargoDto } from '../../dto/orden-de-embargo.dto.js';

export type DescuentoParaExcel = DescuentoDto &
  Partial<OrdenDeEmbargoDto> & { trabajadorNombre: string; beneficiarioNombre: string };

/** Lo que listar para Excel necesita además de las consultas: los nombres de las personas. */
export interface DependenciasDeListadoParaExcel {
  unidadDeTrabajo: UnidadDeTrabajo;
  consultas: ConsultasDeDescuentos;
  personas: { listar(): Promise<Array<{ id: string; nombre: string }>> };
  /** Los terceros de la cuenta: el beneficiario de la retención sale por su nombre. */
  terceros: { listar(): Promise<Array<{ id: string; nombre: string }>> };
}

export class ListarDescuentosParaExcel {
  constructor(private readonly dependencias: DependenciasDeListadoParaExcel) {}

  /** Todos los descuentos que el usuario ve, con el nombre de la persona; la ruta ya exigió ver montos y embargos. */
  ejecutar(operador: Operador): Promise<DescuentoParaExcel[]> {
    const { unidadDeTrabajo, consultas, personas, terceros } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const nombres = new Map((await personas.listar()).map((persona) => [persona.id, persona.nombre]));
      const beneficiarios = new Map((await terceros.listar()).map((tercero) => [tercero.id, tercero.nombre]));
      return (await consultas.listar({})).map((descuento) => ({
        ...descuento,
        ...descuento.orden,
        trabajadorNombre: nombres.get(descuento.trabajadorId) ?? '',
        beneficiarioNombre: beneficiarios.get(descuento.beneficiarioTerceroId ?? '') ?? '',
      }));
    });
  }
}
