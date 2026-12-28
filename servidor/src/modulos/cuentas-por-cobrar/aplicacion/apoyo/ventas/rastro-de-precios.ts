import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import { aCentavos, deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { LineaCalculada } from '../../../dominio/calculo-de-lineas.js';
import { cantidadEnDiezmilesimas, importeBruto } from '../../../dominio/importes-de-venta.js';
import { RECURSO_DE_VENTAS } from './dependencias-de-ventas.js';
import type { VentaGuardada } from './rastro-de-venta.js';

function precioDeLinea({ descripcion, cantidad, precioUnitario, precioDeReferencia, total }: LineaCalculada) {
  const normal = importeBruto(aCentavos(precioDeReferencia!), cantidadEnDiezmilesimas(cantidad));
  return {
    producto: descripcion,
    cantidad,
    precioNormal: precioDeReferencia,
    precioEscrito: precioUnitario,
    diferencia: deCentavos(aCentavos(total) - normal),
  };
}

/** Todo precio escrito queda en la auditoría, también si sube; con quién autorizó la rebaja, si hizo falta. */
export async function auditarPreciosEscritos(auditoria: Auditoria, { ventaId, preparada }: VentaGuardada) {
  const escritas = preparada.calculo.lineas.filter((linea) => linea.precioDeReferencia !== null);
  if (escritas.length === 0) return;
  const autorizado = preparada.calculo.rebajaSobreElTopeEnCentavos > 0 ? preparada.descuentoAutorizado : null;
  await auditoria.registrar({
    recurso: RECURSO_DE_VENTAS,
    registroId: ventaId,
    accion: 'ajustar',
    motivo: 'Precio escrito al vender',
    anterior: {
      preciosEscritos: escritas.map(precioDeLinea),
      autorizadoPor: autorizado?.usuarioId ?? null,
      autoaprobado: autorizado?.autoaprobado ?? false,
    },
  });
}
