import { TipoDeCambio } from '../../core/compartido/dominio/tipo-de-cambio.js';
import { MONEDA_BASE } from '../../core/monedas/dominio/moneda.js';
import { aCentavos, deCentavos } from '../dominio/centavos.js';
import type {
  FiltroDeIntereses,
  InteresCrudo,
  InteresDelReporteDto,
  InteresesDeUnaCuentaDto,
  InteresesDeUnaMonedaDto,
  ReporteDeInteresesDto,
} from './dto/intereses.dto.js';

/** Las tres cifras de un grupo de notas, en centavos. */
interface Cifras {
  bruto: number;
  isr: number;
  neto: number;
}

/** Un grupo de notas sumado: en la moneda de la cuenta y en quetzales. */
interface Suma {
  cantidad: number;
  enMoneda: Cifras;
  enQuetzales: Cifras;
}

const CIFRAS_VACIAS: Cifras = { bruto: 0, isr: 0, neto: 0 };
const SUMA_VACIA: Suma = { cantidad: 0, enMoneda: CIFRAS_VACIAS, enQuetzales: CIFRAS_VACIAS };

/**
 * Llena los equivalentes en quetzales de una nota (V-11): el neto es el que guardó la nota; el ISR, el de la constancia del
 * banco si se escribió (U-8) o, si no, su monto al tipo de la nota, y el bruto, la suma de los dos. Las cuentas en quetzales no convierten nada.
 */
export function conEquivalentes(nota: InteresCrudo): InteresDelReporteDto {
  const sinConstancia = { diferenciaDelIsrEnQuetzales: null, isrConstanciaEnQuetzales: null };
  if (nota.moneda === MONEDA_BASE) {
    return {
      ...nota,
      ...sinConstancia,
      isrRetenidoEnQuetzales: nota.isrRetenido,
      isrCalculadoEnQuetzales: nota.isrRetenido,
      interesBrutoEnQuetzales: nota.interesBruto,
    };
  }
  const calculado = TipoDeCambio.crear(nota.tipoDeCambio).aQuetzales(aCentavos(nota.isrRetenido));
  const constancia = nota.isrConstanciaEnQuetzales === null ? null : aCentavos(nota.isrConstanciaEnQuetzales);
  const isr = constancia ?? calculado;
  return {
    ...nota,
    isrConstanciaEnQuetzales: nota.isrConstanciaEnQuetzales,
    isrRetenidoEnQuetzales: deCentavos(isr),
    isrCalculadoEnQuetzales: deCentavos(calculado),
    diferenciaDelIsrEnQuetzales: constancia === null ? null : deCentavos(constancia - calculado),
    interesBrutoEnQuetzales: deCentavos(isr + aCentavos(nota.netoEnQuetzales)),
  };
}

const sumarCifras = (base: Cifras, { bruto, isr, neto }: Cifras): Cifras => ({
  bruto: base.bruto + bruto,
  isr: base.isr + isr,
  neto: base.neto + neto,
});

/** Suma en centavos enteros: nunca se suman decimales. */
function sumar(base: Suma, nota: InteresDelReporteDto): Suma {
  return {
    cantidad: base.cantidad + 1,
    enMoneda: sumarCifras(base.enMoneda, {
      bruto: aCentavos(nota.interesBruto),
      isr: aCentavos(nota.isrRetenido),
      neto: aCentavos(nota.neto),
    }),
    enQuetzales: sumarCifras(base.enQuetzales, {
      bruto: aCentavos(nota.interesBrutoEnQuetzales),
      isr: aCentavos(nota.isrRetenidoEnQuetzales),
      neto: aCentavos(nota.netoEnQuetzales),
    }),
  };
}

const enTexto = ({ bruto, isr, neto }: Cifras) => ({
  interesBruto: deCentavos(bruto),
  isrRetenido: deCentavos(isr),
  neto: deCentavos(neto),
});

const enTextoEnQuetzales = ({ bruto, isr, neto }: Cifras) => ({
  interesBrutoEnQuetzales: deCentavos(bruto),
  isrRetenidoEnQuetzales: deCentavos(isr),
  netoEnQuetzales: deCentavos(neto),
});

function porCuenta(notas: InteresDelReporteDto[]): InteresesDeUnaCuentaDto[] {
  const sumas = new Map<string, { nota: InteresDelReporteDto; suma: Suma }>();
  for (const nota of notas) {
    const actual = sumas.get(nota.cuentaBancariaId) ?? { nota, suma: SUMA_VACIA };
    sumas.set(nota.cuentaBancariaId, { nota: actual.nota, suma: sumar(actual.suma, nota) });
  }
  return [...sumas.values()]
    .map(({ nota, suma }) => ({
      cuentaBancariaId: nota.cuentaBancariaId,
      cuentaBancariaNombre: nota.cuentaBancariaNombre,
      moneda: nota.moneda,
      cantidad: suma.cantidad,
      ...enTexto(suma.enMoneda),
      ...enTextoEnQuetzales(suma.enQuetzales),
    }))
    .sort((a, b) => a.cuentaBancariaNombre.localeCompare(b.cuentaBancariaNombre));
}

/** Los totales de cada moneda en la suya; los quetzales primero y luego por código. */
function porMoneda(notas: InteresDelReporteDto[]): InteresesDeUnaMonedaDto[] {
  const sumas = new Map<string, Suma>();
  for (const nota of notas) sumas.set(nota.moneda, sumar(sumas.get(nota.moneda) ?? SUMA_VACIA, nota));
  return [...sumas]
    .sort(([a], [b]) => Number(b === MONEDA_BASE) - Number(a === MONEDA_BASE) || a.localeCompare(b))
    .map(([moneda, suma]) => ({ moneda, cantidad: suma.cantidad, ...enTexto(suma.enMoneda) }));
}

/**
 * Arma el reporte de intereses: cada nota, los totales de cada cuenta, los de cada moneda y el total general, que va en
 * quetzales (la suma de los equivalentes) para no mezclar monedas.
 */
export function armarReporteDeIntereses(
  notas: InteresDelReporteDto[],
  { filtro, notasSinDatos }: { filtro: FiltroDeIntereses; notasSinDatos: number },
): ReporteDeInteresesDto {
  const total = notas.reduce(sumar, SUMA_VACIA);
  return {
    desde: filtro.desde,
    hasta: filtro.hasta,
    cuentaBancariaId: filtro.cuentaBancariaId ?? null,
    totalDeNotas: total.cantidad,
    ...enTexto(total.enQuetzales),
    porMoneda: porMoneda(notas),
    notasSinDatos,
    porCuenta: porCuenta(notas),
    intereses: notas,
  };
}
