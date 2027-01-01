import { AccesoDenegado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { exigirPeriodoCerrado, exigirPeriodoDeBono14, fechaDePagoDelBono14 } from '../../../dominio/bono-14.js';
import { PlanillaFueraDeAlcance, PlanillaSinRecibos } from '../../../dominio/errores-de-planilla.js';
import type { GrupoDePago } from '../../../dominio/grupo-de-pago.js';
import { Planilla } from '../../../dominio/planilla.js';
import { porQueNoSePaga } from '../../calculador-de-prestacion-anual.js';
import type { PreparacionDeBono14Dto, SolicitudDePreparacion } from '../../dto/prestacion-anual.dto.js';
import type { VistaDeMontos } from '../../dto/planilla.dto.js';
import type { CalculoDeLasPersonas } from '../../prestacion-anual/calculo-de-las-personas.js';
import type { ConsultasDePrestacionAnual, GrupoDelResumen } from '../../prestacion-anual/puertos.js';
import type { PeriodosDesdeElInicio } from '../../periodos-desde-el-inicio.js';
import type { CalcularPlanilla } from '../planillas/calcular-planilla.js';
import { exigirMontos } from '../planillas/dependencias-de-calculo.js';
import {
  grupoExistente,
  planillaParaModificar,
  type DependenciasDePlanillas,
} from '../planillas/dependencias-de-planillas.js';

export type DependenciasDePrepararBono14 = DependenciasDePlanillas & {
  deLaPrestacion: Pick<ConsultasDePrestacionAnual, 'grupos' | 'planillas'>;
  calculo: Pick<CalculoDeLasPersonas, 'de'>;
  calcular: Pick<CalcularPlanilla, 'ejecutar'>;
  desdeElInicio: Pick<PeriodosDesdeElInicio, 'exigir'>;
};

/** Quien prepara crea las planillas y además las calcula. */
export interface VistaDelQuePrepara extends VistaDeMontos {
  puedeCalcular: boolean;
}

interface Pedido {
  periodo: string;
  fechaDePago: string;
  vista: VistaDelQuePrepara;
}

type Grupo = Readonly<ReturnType<GrupoDePago['instantanea']>>;

/**
 * Con un solo paso deja lista la planilla de Bono 14 de cada grupo con alguien por pagar (PL-20c): la que ya esté sin
 * aprobar se vuelve a calcular y, si la del período ya se aprobó y a alguien le falta, se crea un complemento con solo la
 * diferencia. Todo o nada, en una transacción.
 */
export class PrepararBono14 {
  constructor(private readonly dependencias: DependenciasDePrepararBono14) {}

  /**
   * @throws AccesoDenegado o MontosSinPermiso si no puede calcular.
   * @throws PeriodoDeBono14Invalido, PeriodoDePrestacionAbierto o PlanillaInvalida (p. ej. una fecha de pago antes del 1 de julio).
   * @throws PlanillaSinRecibos si a nadie le falta nada, o PlanillaFueraDeAlcance si no ve a nadie completo.
   */
  ejecutar(operador: Operador, solicitud: SolicitudDePreparacion, vista: VistaDelQuePrepara) {
    exigirMontos(vista);
    if (!vista.puedeCalcular) throw new AccesoDenegado();
    exigirPeriodoDeBono14(solicitud.periodo);
    const { unidadDeTrabajo, reloj, deLaPrestacion } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async (): Promise<PreparacionDeBono14Dto> => {
      const { periodo } = solicitud;
      const hoy = await reloj.hoy(operador);
      exigirPeriodoCerrado(periodo, hoy);
      const fechaDePago = solicitud.fechaDePago ?? fechaDePagoDelBono14(periodo, hoy);
      const resultado: PreparacionDeBono14Dto = { planillas: [], gruposFueraDeAlcance: [] };
      for (const grupo of await deLaPrestacion.grupos()) {
        await this.delGrupo(operador, { grupo, pedido: { periodo, fechaDePago, vista }, resultado });
      }
      exigirAlgo(resultado);
      return resultado;
    });
  }

  private async delGrupo(
    operador: Operador,
    datos: { grupo: GrupoDelResumen; pedido: Pedido; resultado: PreparacionDeBono14Dto },
  ): Promise<void> {
    const { grupo, pedido, resultado } = datos;
    const hay = await this.hayPorPagar(operador, grupo.id, pedido);
    if (hay === null) resultado.gruposFueraDeAlcance.push(grupo.nombre);
    if (!hay) return;
    const { fechaDePago } = pedido;
    const fechas = { tipo: 'bono_14' as const, hasta: fechaDePago, fechaDeDevengo: fechaDePago };
    await this.dependencias.desdeElInicio.exigir(operador, fechas);
    const planillaId = await this.planillaPorCalcular(operador, grupo.id, pedido);
    const calculada = await this.dependencias.calcular.ejecutar(operador, { planillaId, vista: pedido.vista });
    resultado.planillas.push(calculada);
  }

  /** `null` si el usuario no ve a todas las personas del grupo. */
  private async hayPorPagar(operador: Operador, grupoDePagoId: string, pedido: Pedido): Promise<boolean | null> {
    const { periodo, fechaDePago } = pedido;
    const porLeer = {
      planillaId: Identificador.nuevo().valor,
      grupoDePagoId,
      tipo: 'bono_14' as const,
      periodoDePrestacion: periodo,
      desde: fechaDePago,
      hasta: fechaDePago,
    };
    try {
      const { personas } = await this.dependencias.calculo.de(operador, porLeer);
      return personas.some((persona) => porQueNoSePaga(persona) === null);
    } catch (error) {
      if (error instanceof PlanillaFueraDeAlcance) return null;
      throw error;
    }
  }

  /** La que ya está sin aprobar, puesta en la fecha pedida, o una nueva. */
  private async planillaPorCalcular(operador: Operador, grupoDePagoId: string, pedido: Pedido): Promise<string> {
    const { deLaPrestacion, planillas, grupos } = this.dependencias;
    const abierta = (await deLaPrestacion.planillas('bono_14', pedido.periodo)).find(
      (p) => p.grupoDePagoId === grupoDePagoId && (p.estado === 'borrador' || p.estado === 'calculada'),
    );
    if (abierta) {
      const planilla = await planillaParaModificar(planillas, abierta.id);
      planilla.reprogramarPrestacion(pedido.fechaDePago);
      await planillas.guardar(planilla);
      return abierta.id;
    }
    const grupo = (await grupoExistente(grupos, grupoDePagoId)).instantanea();
    return this.crear(operador, grupo, pedido);
  }

  private async crear(operador: Operador, grupo: Grupo, { periodo, fechaDePago }: Pedido): Promise<string> {
    const { correlativos, planillas } = this.dependencias;
    const { numero, anio } = await correlativos.siguiente('planilla.planillas', fechaDePago);
    const planilla = Planilla.crear(Identificador.desde(operador.empresaId), {
      datos: {
        grupoDePagoId: grupo.id.valor,
        tipo: 'bono_14',
        complementaA: null,
        periodoDePrestacion: periodo,
        desde: fechaDePago,
        hasta: fechaDePago,
        fechaDePago,
        fechaDeDevengo: fechaDePago,
        mesDeSeguridadSocial: `${fechaDePago.slice(0, 7)}-01`,
        localidadId: grupo.localidadId,
      },
      numeracion: { numero, anio: anio || Number(fechaDePago.slice(0, 4)) },
    });
    await planillas.agregar(planilla);
    return planilla.id.valor;
  }
}

/** @throws PlanillaFueraDeAlcance o PlanillaSinRecibos si no quedó ninguna planilla. */
function exigirAlgo({ planillas, gruposFueraDeAlcance }: PreparacionDeBono14Dto): void {
  if (planillas.length > 0) return;
  if (gruposFueraDeAlcance.length > 0) throw new PlanillaFueraDeAlcance();
  throw new PlanillaSinRecibos();
}
