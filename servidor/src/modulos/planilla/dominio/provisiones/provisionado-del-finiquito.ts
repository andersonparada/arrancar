/**
 * Lo provisionado de una prestación de la relación que termina: el saldo de su cadena de antigüedad antes de la planilla
 * más el devengo de la propia planilla de finiquito, sin bajar de cero (§34, 2026-12-16, punto 2). Es la única definición:
 * el cómputo que firma el trabajador (`computos_de_finiquito.provisionado`) y el cargo contable (C2) la usan, así que dan
 * la misma cifra.
 */
export function provisionadoDelFiniquito(datos: {
  saldoDeLaCadenaCentavos: number;
  devengoPropioCentavos: number;
}): number {
  return Math.max(datos.saldoDeLaCadenaCentavos + datos.devengoPropioCentavos, 0);
}
