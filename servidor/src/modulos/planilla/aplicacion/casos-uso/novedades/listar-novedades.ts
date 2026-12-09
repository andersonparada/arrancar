import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { proyectarMontosDeNovedad, type FiltroDeNovedades, type NovedadDto } from '../../dto/novedad.dto.js';
import type { VistaDeMontos } from '../../dto/planilla.dto.js';
import { planillaExistente } from '../planillas/dependencias-de-planillas.js';
import type { DependenciasDeNovedades } from './dependencias-de-novedades.js';

export class ListarNovedades {
  constructor(private readonly dependencias: Pick<DependenciasDeNovedades, 'unidadDeTrabajo' | 'consultas'>) {}

  /** Las novedades que el usuario ve, por fecha; el monto sale en blanco si no ve montos. */
  ejecutar(
    operador: Operador,
    { filtro, vista }: { filtro: FiltroDeNovedades; vista: VistaDeMontos },
  ): Promise<NovedadDto[]> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () =>
      (await consultas.listar(filtro)).map((novedad) => proyectarMontosDeNovedad(novedad, vista)),
    );
  }
}

export class ListarNovedadesDeLaPlanilla {
  constructor(
    private readonly dependencias: Pick<DependenciasDeNovedades, 'unidadDeTrabajo' | 'consultas' | 'planillas'>,
  ) {}

  /**
   * Las novedades vigentes del grupo de la planilla dentro de su período, las que ya tomó y las que no.
   * @throws RecursoNoEncontrado si la planilla no existe o el usuario no la ve.
   */
  ejecutar(
    operador: Operador,
    { planillaId, vista }: { planillaId: string; vista: VistaDeMontos },
  ): Promise<NovedadDto[]> {
    const { unidadDeTrabajo, consultas, planillas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const { grupoDePagoId, desde, hasta } = (await planillaExistente(planillas, planillaId)).instantanea();
      const novedades = await consultas.listar({ grupoDePagoId, desde, hasta });
      return novedades.map((novedad) => proyectarMontosDeNovedad(novedad, vista));
    });
  }
}
