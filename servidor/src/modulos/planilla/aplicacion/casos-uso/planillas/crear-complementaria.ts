import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { ComplementariaPendiente } from '../../../dominio/errores-de-planilla.js';
import { Planilla } from '../../../dominio/planilla.js';
import type { PeriodosDesdeElInicio } from '../../periodos-desde-el-inicio.js';
import { proyectarMontosDePlanilla, type PlanillaDto, type VistaDeMontos } from '../../dto/planilla.dto.js';
import type { DependenciasDePlanillas } from './dependencias-de-planillas.js';
import { planillaParaModificar } from './dependencias-de-planillas.js';

export class CrearComplementaria {
  constructor(
    private readonly dependencias: DependenciasDePlanillas & {
      desdeElInicio: Pick<PeriodosDesdeElInicio, 'exigir'>;
    },
  ) {}

  /**
   * Crea, en borrador, una planilla complementaria del mismo período y grupo de una ordinaria ya aprobada: lleva lo que se
   * olvidó (las novedades que ninguna planilla tomó). Los topes del mes, como el de la bonificación, se calculan contra lo
   * ya aprobado. La fecha de pago es la indicada o la de hoy.
   * @throws RecursoNoEncontrado si la original no existe o el usuario no la ve.
   * @throws PlanillaInvalida si la original no es una ordinaria aprobada.
   * @throws PeriodoAnteriorAlInicio si la original es de antes del inicio de la empresa.
   * @throws ComplementariaPendiente si la original ya tiene otra complementaria sin aprobar.
   */
  ejecutar(
    operador: Operador,
    datos: { planillaId: string; fechaDePago: string | null; vista: VistaDeMontos },
  ): Promise<PlanillaDto> {
    const { unidadDeTrabajo, planillas, consultas, correlativos, reloj } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const original = (await planillaParaModificar(planillas, datos.planillaId)).instantanea();
      await this.dependencias.desdeElInicio.exigir(operador, original);
      if (await consultas.hayComplementariaPendiente(original.id.valor)) throw new ComplementariaPendiente();
      const fechaDePago = datos.fechaDePago ?? (await reloj.hoy(operador));
      const { numero, anio } = await correlativos.siguiente('planilla.planillas', original.hasta);
      const complementaria = Planilla.crearComplementaria(original, {
        numeracion: { numero, anio: anio || Number(original.hasta.slice(0, 4)) },
        fechaDePago,
      });
      await planillas.agregar(complementaria);
      return proyectarMontosDePlanilla(await consultas.obtener(complementaria.id.valor), datos.vista);
    });
  }
}
