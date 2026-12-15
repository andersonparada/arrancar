import { DatoInvalido } from '../../core/compartido/dominio/errores.js';
import { aCentavos } from './centavos.js';

/** El interés bruto y el ISR que el banco retuvo (H8); el `monto` de la nota es el neto: bruto - ISR. */
export interface DatosDeIntereses {
  interesBruto?: string | null;
  isrRetenido?: string | null;
  /**
   * Solo en una cuenta en moneda extranjera (U-8): el ISR en quetzales tal como lo dice la constancia del banco. Con él, el
   * bruto en quetzales es el neto convertido más este ISR, y el reporte muestra la diferencia con el cálculo al tipo de la nota.
   */
  isrConstanciaEnQuetzales?: string | null;
}

/** Lo que guarda un movimiento: los dos datos, o `null` en los dos. */
export interface PropiedadesDeIntereses {
  interesBruto: string | null;
  isrRetenido: string | null;
  isrConstanciaEnQuetzales: string | null;
}

export class DatosDeInteresesObligatorios extends DatoInvalido {
  readonly codigo = 'datos_de_intereses_obligatorios';

  constructor() {
    super('Este concepto pide el interés bruto y el ISR retenido (escriba 0.00 si el banco no retuvo).');
  }
}

export class DatosDeInteresesNoAplican extends DatoInvalido {
  readonly codigo = 'datos_de_intereses_no_aplican';

  constructor() {
    super(
      'El interés bruto y el ISR retenido solo van en notas con un concepto que los pide, como «Intereses ganados».',
    );
  }
}

export class InteresesNoCuadran extends DatoInvalido {
  readonly codigo = 'intereses_no_cuadran';

  constructor() {
    super('El interés bruto debe ser igual al monto (el neto que acreditó el banco) más el ISR retenido.');
  }
}

export class IsrDeConstanciaNoAplica extends DatoInvalido {
  readonly codigo = 'isr_de_constancia_no_aplica';

  constructor() {
    super('El ISR de la constancia en quetzales solo va en las notas de intereses de una cuenta en moneda extranjera.');
  }
}

const hay = (dato: string | null | undefined): dato is string => dato !== null && dato !== undefined;

/** Bruto = monto (el neto) + ISR, con ISR no negativo y solo en una nota de crédito. */
function cuadran({ tipo, monto }: { tipo: string; monto: string }, bruto: string, isrRetenido: string): boolean {
  const isr = aCentavos(isrRetenido);
  return tipo === 'credito' && isr >= 0 && aCentavos(bruto) === aCentavos(monto) + isr;
}

/**
 * Revisa los datos de intereses de una nota contra su concepto: si el concepto los pide, vienen los dos y
 * cuadran (bruto = monto + ISR, ISR no negativo, nota de crédito); si no los pide, no viene ninguno.
 * @throws DatosDeInteresesObligatorios, DatosDeInteresesNoAplican o InteresesNoCuadran.
 */
export function exigirInteresesCoherentes(
  nota: DatosDeIntereses & { tipo: string; monto: string },
  conceptoPideIntereses: boolean,
): void {
  const { interesBruto, isrRetenido } = nota;
  if (!conceptoPideIntereses) {
    if (hay(interesBruto) || hay(isrRetenido)) throw new DatosDeInteresesNoAplican();
    return;
  }
  if (!hay(interesBruto) || !hay(isrRetenido)) throw new DatosDeInteresesObligatorios();
  if (!cuadran(nota, interesBruto, isrRetenido)) throw new InteresesNoCuadran();
  exigirConstanciaNoNegativa(nota.isrConstanciaEnQuetzales);
}

/** El ISR de la constancia no puede ser negativo. @throws InteresesNoCuadran */
function exigirConstanciaNoNegativa(constancia: string | null | undefined): void {
  if (hay(constancia) && aCentavos(constancia) < 0) throw new InteresesNoCuadran();
}

/**
 * El ISR de la constancia en quetzales solo tiene sentido si la cuenta es en moneda extranjera y la nota lleva intereses.
 * @throws IsrDeConstanciaNoAplica
 */
export function exigirConstanciaEnMonedaExtranjera(datos: DatosDeIntereses, moneda: string): void {
  if (!hay(datos.isrConstanciaEnQuetzales)) return;
  if (moneda === 'GTQ' || !hay(datos.interesBruto)) throw new IsrDeConstanciaNoAplica();
}
