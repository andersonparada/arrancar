import type {
  ConceptoEnElEvento,
  DatosDeMovimientoEnElEvento,
} from '../../../../core/contratos/bancos-movimientos.contratos.js';
import { HechoIncompleto } from '../errores-de-hechos.js';
import type { LineaPlanificada } from '../plan-de-hecho.js';

/** Los conceptos de Bancos que marcan una nota para que Cuentas por pagar la aplique (su dinero espera en `pagos_por_aplicar`). */
const CLAVE_DE_PAGO_A_PROVEEDOR = 'pago_a_proveedor';

type Lado = Pick<LineaPlanificada, 'debe' | 'haber'>;

/** El monto del lado que se pide: `enElDebe` lo pone en el debe, y si no, en el haber. */
export const ladoDe = (enElDebe: boolean, monto: number): Lado =>
  enElDebe ? { debe: monto, haber: 0 } : { debe: 0, haber: monto };

/** Un crédito entra dinero al banco (debe); un débito o un cheque lo sacan (haber). */
export const entraAlBanco = (tipo: DatosDeMovimientoEnElEvento['tipo']): boolean => tipo === 'credito';

/** La cuenta bancaria del movimiento, con su llave y auxiliar. */
export function lineaDelBanco(cuentaBancariaId: string, enElDebe: boolean, monto: number): LineaPlanificada {
  return { rol: 'cuenta_bancaria', llave: cuentaBancariaId, cuentaBancariaId, ...ladoDe(enElDebe, monto) };
}

/**
 * La cuenta de un concepto: la de su enlace de `concepto_bancario` o, si es el concepto de una nota marcada para Cuentas
 * por pagar, `pagos_por_aplicar` (el dinero de un pago que aún no se aplicó a facturas no es un gasto).
 */
export function lineaDelConcepto(
  concepto: ConceptoEnElEvento,
  datos: { enElDebe: boolean; marcado: boolean },
): LineaPlanificada {
  const lado = ladoDe(datos.enElDebe, concepto.montoCentavos);
  if (datos.marcado && concepto.claveDeSistema === CLAVE_DE_PAGO_A_PROVEEDOR)
    return { rol: 'pagos_por_aplicar', ...lado };
  return { rol: 'concepto_bancario', llave: concepto.conceptoId, ...lado };
}

function conceptosDe(conceptos: readonly ConceptoEnElEvento[], nombre: string): readonly ConceptoEnElEvento[] {
  if (conceptos.length === 0) throw new HechoIncompleto(nombre, 'conceptos');
  return conceptos;
}

/**
 * Los intereses ganados: entra el neto al banco, el ISR que retuvo el banco es **gasto** de ISR de rentas de capital
 * (pago definitivo, no se acredita) y el ingreso va por el bruto (E-3).
 */
function lineasDeIntereses(datos: DatosDeMovimientoEnElEvento, nombre: string): LineaPlanificada[] {
  const [concepto] = conceptosDe(datos.conceptos, nombre);
  return [
    lineaDelBanco(datos.cuentaBancariaId, true, datos.montoCentavos),
    { rol: 'isr_sobre_intereses', debe: datos.isrRetenidoCentavos ?? 0, haber: 0 },
    lineaDelConcepto(
      { ...concepto!, montoCentavos: datos.interesBrutoCentavos ?? 0 },
      { enElDebe: false, marcado: false },
    ),
  ];
}

/** Lo que un movimiento sin origen hace en la contabilidad: el banco contra el reparto por concepto (§7). */
export function lineasDeMovimiento(datos: DatosDeMovimientoEnElEvento, nombre: string): LineaPlanificada[] {
  const conIsr =
    datos.tipo === 'credito' && datos.interesBrutoCentavos !== null && (datos.isrRetenidoCentavos ?? 0) > 0;
  if (conIsr) return lineasDeIntereses(datos, nombre);
  const entra = entraAlBanco(datos.tipo);
  const marcado = datos.marcadoParaCuentasPorPagar;
  return [
    lineaDelBanco(datos.cuentaBancariaId, entra, datos.montoCentavos),
    ...conceptosDe(datos.conceptos, nombre).map((concepto) =>
      lineaDelConcepto(concepto, { enElDebe: !entra, marcado }),
    ),
  ];
}

/**
 * El cambio de concepto o de desglose de un movimiento: lo que los conceptos viejos tenían al otro lado del banco sale y
 * lo que tienen los nuevos entra. Compensadas las cuentas, solo queda lo que cambia de cuenta.
 */
export function lineasDeReclasificacion(datos: {
  tipo: DatosDeMovimientoEnElEvento['tipo'];
  antes: { conceptos: readonly ConceptoEnElEvento[]; marcado: boolean };
  despues: { conceptos: readonly ConceptoEnElEvento[]; marcado: boolean };
}): LineaPlanificada[] {
  const enElDebe = !entraAlBanco(datos.tipo);
  const quitar = datos.antes.conceptos.map((c) => ({
    ...lineaDelConcepto(c, { enElDebe: !enElDebe, marcado: datos.antes.marcado }),
    sale: true,
  }));
  const poner = datos.despues.conceptos.map((c) => lineaDelConcepto(c, { enElDebe, marcado: datos.despues.marcado }));
  return [...quitar, ...poner];
}
