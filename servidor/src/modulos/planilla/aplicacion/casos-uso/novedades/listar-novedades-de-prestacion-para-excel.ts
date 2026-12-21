import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { NovedadDto } from '../../dto/novedad.dto.js';
import type { ConsultasDeNovedades } from '../../puertos/puertos-de-novedades.js';
import type { ConsultasDePagosDePrestacion } from '../../puertos/puertos-de-pagos-de-prestacion.js';

/** Una novedad de monto de aguinaldo o de Bono 14 con los nombres que se escriben en Excel. */
export type NovedadDePrestacionParaExcel = NovedadDto & {
  trabajadorNombre: string;
  conceptoNombre: string;
  /** El número de la planilla que ya tomó el pago, si alguna lo tomó. */
  planilla: number | null;
  estadoDelPago: string;
};

const ESTADOS_DE_PLANILLA: Record<string, string> = {
  borrador: 'En planilla en borrador',
  calculada: 'En planilla calculada',
  aprobada: 'Pagado en planilla aprobada',
  pagada: 'Pagado en planilla pagada',
};

/** En qué punto está el pago: sin planilla, esperando el cálculo; con ella, el estado de la planilla que lo tomó. */
const estadoDelPago = (planilla: { estado: string } | undefined): string =>
  planilla ? (ESTADOS_DE_PLANILLA[planilla.estado] ?? planilla.estado) : 'Pendiente de calcular';

export interface DependenciasDeListadoDePrestaciones {
  unidadDeTrabajo: UnidadDeTrabajo;
  consultas: Pick<ConsultasDeNovedades, 'listar'>;
  pagos: Pick<ConsultasDePagosDePrestacion, 'planillasDe'>;
  personas: { listar(): Promise<Array<{ id: string; nombre: string }>> };
  /** Los conceptos de aguinaldo y de Bono 14 de la empresa. */
  conceptosDePrestacion: { listar(): Promise<Array<{ id: string; nombre: string }>> };
}

export class ListarNovedadesDePrestacionParaExcel {
  constructor(private readonly dependencias: DependenciasDeListadoDePrestaciones) {}

  /** Los pagos vigentes de aguinaldo y de Bono 14 que el usuario ve; la ruta ya exigió ver montos. */
  ejecutar(operador: Operador): Promise<NovedadDePrestacionParaExcel[]> {
    const { unidadDeTrabajo, consultas, personas, conceptosDePrestacion, pagos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const trabajadores = new Map((await personas.listar()).map((persona) => [persona.id, persona.nombre]));
      const conceptos = new Map(
        (await conceptosDePrestacion.listar()).map((concepto) => [concepto.id, concepto.nombre]),
      );
      const vigentes = (await consultas.listar({})).filter(
        (novedad) => novedad.clase === 'monto' && conceptos.has(novedad.conceptoId ?? ''),
      );
      const tomadas = await pagos.planillasDe([...new Set(vigentes.flatMap((n) => n.planillaId ?? []))]);
      return vigentes.map((novedad) => {
        const planilla = tomadas.get(novedad.planillaId ?? '');
        return {
          ...novedad,
          trabajadorNombre: trabajadores.get(novedad.trabajadorId) ?? '',
          conceptoNombre: conceptos.get(novedad.conceptoId ?? '') ?? '',
          planilla: planilla?.numero ?? null,
          estadoDelPago: estadoDelPago(planilla),
        };
      });
    });
  }
}
