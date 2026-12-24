import { TIPOS_DE_DEVOLUCION } from '../../dominio/clase-del-cargo.js';

/**
 * La gemela SQL de `etiquetaDe`, sobre `documentos` con el alias que se le diga (texto para `sql.raw`): `A-123`, o
 * «Dinero devuelto 12/2026 (recibo CV-88)».
 */
export const etiquetaDelDocumento = (alias: string): string =>
  `case when ${alias}.tipo in (${TIPOS_DE_DEVOLUCION.map((tipo) => `'${tipo}'`).join(', ')})
    then 'Dinero devuelto ' || ${alias}.numero
      || coalesce(' (recibo ' || (${reciboDeOrigen(alias)}) || ')', '')
    else concat_ws('-', ${alias}.serie, ${alias}.numero) end`;

/** El número del recibo del cheque del que viene lo devuelto; nulo en los demás documentos. */
export const reciboDeOrigen = (alias: string): string =>
  `select coalesce(rec.numero_impreso, rec.numero::text) from cuentas_por_cobrar.devoluciones_de_saldo dev
    join cuentas_por_cobrar.cobros rec on rec.id = dev.cobro_id where dev.id = ${alias}.devolucion_de_saldo_id`;
