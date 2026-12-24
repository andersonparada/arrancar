import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { sinMiles } from '@/modulos/core/utilidades/numero-escrito';
import { MONEDA_BASE } from '@/modulos/core/utilidades/opciones-de-moneda';
import { aCentavos, deCentavos } from '../comunes/centavos';

export type ResultadoDeComparacion =
  { estado: 'sin_saldo' } | { estado: 'coincide' } | { estado: 'difiere'; diferencia: string };

/** Lo que `faltaParaTerminar` necesita saber. */
export interface DatosParaTerminar {
  saldoEstadoDeCuenta: string | null;
  saldoQueDebeMostrarElEstadoDeCuenta: string;
  estadoDeCuenta: unknown | null;
}

/**
 * Pasa lo que escribió el usuario (por ejemplo `1,250.5`) a texto con el formato de la API (`1250.5`), o `null` si
 * está vacío o no es un importe válido de hasta 2 decimales. La coma solo se quita si separa miles: «1,5» no es 15.
 */
export function normalizarMonto(texto: string): string | null {
  const limpio = sinMiles(texto).trim();
  return /^-?\d+(\.\d{1,2})?$/.test(limpio) ? limpio : null;
}

/** Compara en centavos el saldo escrito con el calculado; la diferencia es calculado menos transcrito. */
export function compararSaldo(escrito: string | null, calculado: string): ResultadoDeComparacion {
  const monto = escrito === null ? null : normalizarMonto(escrito);
  if (monto === null) return { estado: 'sin_saldo' };
  const diferencia = aCentavos(calculado) - aCentavos(monto);
  return diferencia === 0 ? { estado: 'coincide' } : { estado: 'difiere', diferencia: deCentavos(diferencia) };
}

/**
 * Lo que dice la pantalla cuando no coincide: el monto siempre positivo y hacia qué lado está el banco.
 * `diferencia` es calculado menos transcrito: si es positiva, el estado de cuenta muestra menos.
 */
export function textoDeDiferencia(diferencia: string, moneda = MONEDA_BASE): string {
  const centavos = aCentavos(diferencia);
  const monto = formatearMonto(deCentavos(Math.abs(centavos)), moneda);
  const lado = centavos > 0 ? 'menos' : 'más';
  return `Difiere en ${monto}: el estado de cuenta muestra ${monto} ${lado} que el saldo calculado. Revise las marcas o registre la nota que falte.`;
}

/** Los motivos por los que aún no se puede terminar la conciliación; vacío si ya se puede. */
export function faltaParaTerminar(datos: DatosParaTerminar, exigeArchivo = false): string[] {
  const motivos: string[] = [];
  const resultado = compararSaldo(datos.saldoEstadoDeCuenta, datos.saldoQueDebeMostrarElEstadoDeCuenta);
  if (resultado.estado === 'sin_saldo') motivos.push('Escriba el saldo final que muestra el estado de cuenta.');
  if (resultado.estado === 'difiere') {
    motivos.push(
      'El saldo del estado de cuenta no coincide con el calculado: revise las marcas o registre la nota que falte.',
    );
  }
  if (exigeArchivo && !datos.estadoDeCuenta) motivos.push('Adjunte el estado de cuenta (PDF o foto) del banco.');
  return motivos;
}
