import { CERO, aEntero, entre, fraccion, por, sumar, type Fraccion } from '../calculo/fraccion.js';
import { parteDeDiezmilesimas } from '../calculo/dinero.js';

/** El mes de la bonificación incentivo son 30 días (D22-2). */
const DIAS_DE_LA_BONIFICACION = 30;

/** Lo pendiente de una labor en una fecha, de un mismo tipo de persona. */
export interface PendienteDeLaLabor {
  laborDelDiaId: string;
  conSueldo: boolean;
  cotiza: boolean;
  salarialCentavos: number;
  /** Lo pagado con un monto aparte: la planilla no le calcula séptimo. */
  aparteCentavos: number;
  /** Diezmilésimas de día. */
  partes: number;
  pendientes: number;
  incompletos: number;
  /** El parámetro mensual vigente en la fecha, en centavos. */
  bonificacionMensualCentavos: number;
}

/** El costo directo pendiente de una labor, sin las cargas (§10.4). */
export interface CostoEstimadoDeLabor {
  laborDelDiaId: string;
  salarialCentavos: number;
  salarialConIgssCentavos: number;
  bonificacionCentavos: number;
  renglonesPendientes: number;
  renglonesIncompletos: number;
}

interface Exacto {
  salarial: Fraccion;
  conIgss: Fraccion;
  bonificacion: Fraccion;
  pendientes: number;
  incompletos: number;
}

const SIN_COSTO: Exacto = { salarial: CERO, conIgss: CERO, bonificacion: CERO, pendientes: 0, incompletos: 0 };

/** El pago con su séptimo y la bonificación de lo trabajado y de su descanso; con sueldo, sin ninguno de los dos. */
function sumarFila(exacto: Exacto, fila: PendienteDeLaLabor, divisor: number): Exacto {
  const conDescanso = fila.conSueldo ? fraccion(1) : fraccion(divisor + 1, divisor);
  const salarial = sumar(por(fraccion(fila.salarialCentavos), conDescanso), fraccion(fila.aparteCentavos));
  const diaria = entre(fraccion(fila.bonificacionMensualCentavos), fraccion(DIAS_DE_LA_BONIFICACION));
  const bonificacion = por(por(diaria, parteDeDiezmilesimas(fila.partes)), conDescanso);
  return {
    salarial: sumar(exacto.salarial, salarial),
    conIgss: fila.cotiza ? sumar(exacto.conIgss, salarial) : exacto.conIgss,
    bonificacion: sumar(exacto.bonificacion, bonificacion),
    pendientes: exacto.pendientes + fila.pendientes,
    incompletos: exacto.incompletos + fila.incompletos,
  };
}

/** Redondea cada monto contra lo acumulado: la suma de las labores es el total redondeado una sola vez. */
function redondeador(): (monto: Fraccion) => number {
  let acumulado = CERO;
  return (monto) => {
    const antes = aEntero(acumulado);
    acumulado = sumar(acumulado, monto);
    return aEntero(acumulado) - antes;
  };
}

/** El salario, el séptimo y la bonificación pendientes de cada labor, a partir de sus filas. */
export function costoEstimadoPorLabor(filas: PendienteDeLaLabor[], divisor: number): CostoEstimadoDeLabor[] {
  const porLabor = new Map<string, Exacto>();
  for (const fila of filas) {
    const exacto = porLabor.get(fila.laborDelDiaId) ?? SIN_COSTO;
    porLabor.set(fila.laborDelDiaId, sumarFila(exacto, fila, divisor));
  }
  const [salarial, conIgss, bonificacion] = [redondeador(), redondeador(), redondeador()];
  return [...porLabor].map(([laborDelDiaId, exacto]) => ({
    laborDelDiaId,
    salarialCentavos: salarial(exacto.salarial),
    salarialConIgssCentavos: conIgss(exacto.conIgss),
    bonificacionCentavos: bonificacion(exacto.bonificacion),
    renglonesPendientes: exacto.pendientes,
    renglonesIncompletos: exacto.incompletos,
  }));
}
