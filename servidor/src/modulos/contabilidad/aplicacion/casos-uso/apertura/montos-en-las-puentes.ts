import type { DatosDeDocumentoRegistrado } from '../../../../core/contratos/libro-de-compras.contratos.js';
import type { RolDeCuenta } from '../../../../core/contratos/contabilidad.contratos.js';
import {
  lineasDeCostoDeLaCompra,
  lineasDeCostoDeLaNota,
} from '../../../dominio/hechos/reglas/libro-de-compras-lineas.js';

/** El módulo cuyo auxiliar recoge en la apertura lo que quedó en cada puente. */
const MODULO_DE_LA_PUENTE: Partial<Record<RolDeCuenta, string>> = {
  puente_compras_de_activos: 'activos-fijos',
  puente_compras_de_inventario: 'inventarios',
};

/** Lo que las compras dejaron en cada puente, por módulo y en centavos (una nota de crédito resta). */
export function montosEnLasPuentes(compras: readonly DatosDeDocumentoRegistrado[]): Map<string, number> {
  const montos = new Map<string, number>();
  const lineas = compras.flatMap(({ tipo, lineas: suyas }) =>
    tipo === 'nota_de_credito' ? lineasDeCostoDeLaNota(suyas, false) : lineasDeCostoDeLaCompra(suyas),
  );
  for (const { rol, debe, haber } of lineas) {
    const modulo = MODULO_DE_LA_PUENTE[rol];
    if (modulo) montos.set(modulo, (montos.get(modulo) ?? 0) + debe - haber);
  }
  return montos;
}
