import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { NovedadDto } from '../../dto/novedad.dto.js';
import type { ConsultasDeNovedades } from '../../puertos/puertos-de-novedades.js';

/** Una novedad de monto de aguinaldo o de Bono 14 con los nombres que se escriben en Excel. */
export type NovedadDePrestacionParaExcel = NovedadDto & { trabajadorNombre: string; conceptoNombre: string };

export interface DependenciasDeListadoDePrestaciones {
  unidadDeTrabajo: UnidadDeTrabajo;
  consultas: Pick<ConsultasDeNovedades, 'listar'>;
  personas: { listar(): Promise<Array<{ id: string; nombre: string }>> };
  /** Los conceptos de aguinaldo y de Bono 14 de la empresa. */
  conceptosDePrestacion: { listar(): Promise<Array<{ id: string; nombre: string }>> };
}

export class ListarNovedadesDePrestacionParaExcel {
  constructor(private readonly dependencias: DependenciasDeListadoDePrestaciones) {}

  /** Los pagos vigentes de aguinaldo y de Bono 14 que el usuario ve; la ruta ya exigió ver montos. */
  ejecutar(operador: Operador): Promise<NovedadDePrestacionParaExcel[]> {
    const { unidadDeTrabajo, consultas, personas, conceptosDePrestacion } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const trabajadores = new Map((await personas.listar()).map((persona) => [persona.id, persona.nombre]));
      const conceptos = new Map(
        (await conceptosDePrestacion.listar()).map((concepto) => [concepto.id, concepto.nombre]),
      );
      return (await consultas.listar({}))
        .filter((novedad) => novedad.clase === 'monto' && conceptos.has(novedad.conceptoId ?? ''))
        .map((novedad) => ({
          ...novedad,
          trabajadorNombre: trabajadores.get(novedad.trabajadorId) ?? '',
          conceptoNombre: conceptos.get(novedad.conceptoId ?? '') ?? '',
        }));
    });
  }
}
