/**
 * Las pruebas de Cuentas por pagar escriben filas en quetzales (`diseno-multimoneda.md` §6.5): el equivalente en
 * quetzales es el mismo monto, salvo que la prueba lo dé aparte. Se calcula del valor final, después de los `cambios`
 * del caso, para que una prueba que cambia el total no tenga que repetirlo.
 */

/** Documento: `totalEnQuetzales` y `retencionesEnQuetzales` igual a `total` y `retenciones` (0 si no hay). */
export function conEquivalentesDelDocumento<T extends { total?: unknown; retenciones?: unknown }>(
  valores: T,
): T & { totalEnQuetzales: string; retencionesEnQuetzales: string } {
  return {
    totalEnQuetzales: valores.total as string,
    retencionesEnQuetzales: (valores.retenciones as string | undefined) ?? '0',
    ...valores,
  };
}

/** Pago, aplicación de nota, ajuste o reintegro: `montoEnQuetzales` igual a `monto`. */
export function conMontoEnQuetzales<T extends { monto?: unknown }>(valores: T): T & { montoEnQuetzales: string } {
  return { montoEnQuetzales: valores.monto as string, ...valores };
}

/** Línea de pago: `montoPagado` y `montoEnQuetzales` igual a `monto`. */
export function conMontosConvertidos<T extends { monto?: unknown }>(
  valores: T,
): T & { montoPagado: string; montoEnQuetzales: string } {
  return { montoPagado: valores.monto as string, montoEnQuetzales: valores.monto as string, ...valores };
}
