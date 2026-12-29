import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { CifrasDePreparados, PreparadosDto } from '../../dto/preparados.dto.js';
import type { VistaDeRecetas } from '../../dto/receta.dto.js';
import type { ConsultasDePreparados, SumaDePreparados } from '../../puertos/consultas-de-preparados.js';

interface Dependencias {
  unidadDeTrabajo: UnidadDeTrabajo;
  reloj: Reloj;
  preparados: ConsultasDePreparados;
}

function cifras({ cantidad, costo }: SumaDePreparados, verCostos: boolean): CifrasDePreparados {
  const vendidas = Number(cantidad);
  if (!verCostos) return { cantidad };
  const porUnidad = vendidas > 0 ? Number(costo) / vendidas : 0;
  return { cantidad, costo: Number(costo).toFixed(2), costoPorUnidad: porUnidad.toFixed(2) };
}

/** «Preparados y vendidos» de una receta: no suman a la bodega, así que se cuentan aquí (`PRODUCCION.md` §1). */
export class ConsultarPreparados {
  constructor(private readonly dependencias: Dependencias) {}

  /** @throws RecursoNoEncontrado. */
  ejecutar(
    operador: Operador,
    { recetaId, vista }: { recetaId: string; vista: VistaDeRecetas },
  ): Promise<PreparadosDto> {
    const { unidadDeTrabajo, preparados, reloj } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const unidad = await preparados.unidadDe(recetaId);
      if (unidad === null) throw new RecursoNoEncontrado('La receta');
      const inicioDelMes = `${(await reloj.hoy(operador)).slice(0, 8)}01`;
      return {
        unidad,
        esteMes: cifras(await preparados.sumar(recetaId, inicioDelMes), vista.verCostos),
        total: cifras(await preparados.sumar(recetaId, null), vista.verCostos),
      };
    });
  }
}
