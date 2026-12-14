import { aCentavos, aQuetzales, centavosATexto, tipoEscalado } from '@/modulos/core/utilidades/conversion-de-montos';
import { MONEDA_BASE } from '@/modulos/core/utilidades/opciones-de-moneda';
import { opcionesDeRegistros, type OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';

/** La moneda de la cuenta elegida; quetzales si no hay cuenta o no se encuentra. */
export function monedaDeLaCuenta(opciones: OpcionDeRegistro[], cuentaId: string | null): string {
  if (!cuentaId) return MONEDA_BASE;
  return opciones.find((opcion) => opcion.valor === cuentaId)?.moneda ?? MONEDA_BASE;
}

/** La moneda de la cuenta con ese id en el catálogo de cuentas; quetzales si no hay cuenta o no se encuentra. */
export function monedaDeLaCuentaPorId(cuentas: { id: string; moneda: string }[], cuentaId: string | null): string {
  return cuentas.find((cuenta) => cuenta.id === cuentaId)?.moneda ?? MONEDA_BASE;
}

/** Los registros de una lista con la moneda de su cuenta, tomada del catálogo de cuentas (el servidor no la manda). */
export function conMonedaDeLaCuenta<R extends { cuentaBancariaId: string }>(
  registros: R[],
  cuentas: { id: string; moneda: string }[],
): (R & { moneda: string })[] {
  const monedas = new Map(cuentas.map((cuenta) => [cuenta.id, cuenta.moneda]));
  return registros.map((registro) => ({ ...registro, moneda: monedas.get(registro.cuentaBancariaId) ?? MONEDA_BASE }));
}

/**
 * Como `conMonedaDeLaCuenta`, pero sin moneda (`undefined`) cuando la cuenta no está en el catálogo: así no se
 * muestra un monto en quetzales que quizá es de otra moneda.
 */
export function conMonedaSiSeConoce<R extends { cuentaBancariaId: string }>(
  registros: R[],
  cuentas: { id: string; moneda: string }[],
): (R & { moneda?: string })[] {
  const monedas = new Map(cuentas.map((cuenta) => [cuenta.id, cuenta.moneda]));
  return registros.map((registro) => ({ ...registro, moneda: monedas.get(registro.cuentaBancariaId) }));
}

/** El nombre de la cuenta con su moneda cuando no es el quetzal: «Ahorro (USD)». */
export const textoDeCuentaConMoneda = (nombre: string, moneda: string): string =>
  moneda === MONEDA_BASE ? nombre : `${nombre} (${moneda})`;

/**
 * El equivalente en quetzales de un monto, solo para mostrarlo mientras se escribe (el servidor calcula el definitivo);
 * `null` si el monto o el tipo no son válidos.
 */
export function equivalenteEnQuetzales(monto: string | number, tipo: string | null): string | null {
  const centavos = aCentavos(String(monto));
  const escalado = tipo ? tipoEscalado(tipo) : null;
  if (centavos === null || escalado === null) return null;
  return centavosATexto(aQuetzales(centavos, escalado));
}

/** Las cuentas para elegir (en el orden recibido), con su moneda y, si es extranjera, también en el texto. */
export function opcionesDeCuentasConMoneda(
  cuentas: { nombre: string; moneda: string }[],
  obligatoria = true,
): OpcionDeRegistro[] {
  const texto = (cuenta: { nombre: string; moneda: string }): string =>
    textoDeCuentaConMoneda(cuenta.nombre, cuenta.moneda);
  const [vacia, ...opciones] = opcionesDeRegistros(
    cuentas as { id: string; nombre: string; moneda: string }[],
    texto,
    obligatoria,
  );
  return [vacia!, ...opciones.map((opcion, indice) => ({ ...opcion, moneda: cuentas[indice]!.moneda }))];
}
