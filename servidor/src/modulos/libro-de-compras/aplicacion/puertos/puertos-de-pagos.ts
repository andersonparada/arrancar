import type { ContextoEmpresa } from '../../../core/compartido/aplicacion/contexto-empresa.js';

/** Si la empresa anota en el libro cómo se pagó cada compra (`libro-de-compras.compras_pagadas.activas`). */
export interface ComprasPagadas {
  activas(contexto: ContextoEmpresa): Promise<boolean>;
}
