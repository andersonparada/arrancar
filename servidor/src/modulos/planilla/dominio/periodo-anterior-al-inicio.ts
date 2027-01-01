import { ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';
import { esDePrestacionAnual, type DatosDePlanilla } from './datos-de-planilla.js';

export type FechasDeLaPlanilla = Pick<DatosDePlanilla, 'tipo' | 'hasta' | 'fechaDeDevengo'>;

/** El día que dice si la planilla es de antes: el fin del período o, en una prestación anual, el día en que se devenga. */
export const fechaQueCuenta = ({ tipo, hasta, fechaDeDevengo }: FechasDeLaPlanilla): string =>
  esDePrestacionAnual(tipo) ? fechaDeDevengo : hasta;

/**
 * Lo terminado antes del inicio de la empresa se pagó fuera del sistema y va en los saldos iniciales (CT-ORI-p). El
 * período que cruza el inicio sí se paga, y sin inicio definido no se rechaza nada.
 */
export const terminoAntesDelInicio = (planilla: FechasDeLaPlanilla, inicioDeLaEmpresa: string | null): boolean =>
  inicioDeLaEmpresa !== null && fechaQueCuenta(planilla) < inicioDeLaEmpresa;

/** Con qué se paga lo que todavía se debe: solo se nombra lo que la cuenta tiene activo. */
export interface ModulosParaPagarLoAnterior {
  contabilidad: boolean;
  bancos: boolean;
}

/** «esos sueldos… los» o «esas prestaciones… las». */
interface Deuda {
  cuales: string;
  pronombre: 'los' | 'las';
}

const SUELDOS: Deuda = { cuales: 'esos sueldos', pronombre: 'los' };
const PRESTACIONES: Deuda = { cuales: 'esas prestaciones', pronombre: 'las' };

const comoSePaga = ({ cuales, pronombre }: Deuda, { contabilidad, bancos }: ModulosParaPagarLoAnterior): string => {
  if (!contabilidad) return `Si todavía debe ${cuales}, págue${pronombre} fuera de la planilla.`;
  const desdeBancos = bancos ? ' y se pagan desde Bancos con un concepto ligado a Sueldos por pagar' : '';
  return `Si todavía debe ${cuales}, su contador ${pronombre} pone en la apertura${desdeBancos}.`;
};

const dia = (fecha: string): string => fecha.split('-').reverse().join('/');

export class PeriodoAnteriorAlInicio extends ReglaDeNegocioInfringida {
  readonly codigo = 'planilla_anterior_al_inicio';

  constructor(
    planilla: FechasDeLaPlanilla,
    { inicio, modulos }: { inicio: string; modulos: ModulosParaPagarLoAnterior },
  ) {
    const esDeSueldos = planilla.tipo !== 'finiquito' && !esDePrestacionAnual(planilla.tipo);
    const deuda = comoSePaga(esDeSueldos ? SUELDOS : PRESTACIONES, modulos);
    super(
      `Este período terminó antes del inicio de la empresa en Arrancar (${dia(inicio)}). ` +
        `Lo ya pagado va en los saldos iniciales. ${deuda}`,
    );
  }
}

/** Fijar o mover el inicio no deja planillas aprobadas terminadas antes: lo de antes se pagó fuera (CT-ORI-p). */
export class PlanillasAnterioresAlInicio extends ReglaDeNegocioInfringida {
  readonly codigo = 'planillas_anteriores_al_inicio';

  constructor({ cantidad, primera, inicio }: { cantidad: number; primera: string; inicio: string }) {
    const hay =
      cantidad === 1
        ? `Hay 1 planilla aprobada que termina antes del ${dia(inicio)}: llega hasta el ${dia(primera)}`
        : `Hay ${cantidad} planillas aprobadas que terminan antes del ${dia(inicio)}; la más antigua llega hasta el ${dia(primera)}`;
    super(`${hay}. Elija una fecha de inicio que no deje planillas fuera, o anúlelas.`);
  }
}
