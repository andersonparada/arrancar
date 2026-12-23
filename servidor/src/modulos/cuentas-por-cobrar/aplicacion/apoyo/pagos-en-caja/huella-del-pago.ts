import { createHash } from 'node:crypto';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { PeticionDePagoEnCaja } from '../../dto/pago-en-caja.dto.js';

/** `undefined`, `null` y texto vacío son lo mismo: un reintento no cambia de contenido por eso. */
const limpio = (texto: string | null | undefined) => texto?.trim() || null;

const aplicacionesCanonicas = ({ aplicaciones }: PeticionDePagoEnCaja) =>
  [...aplicaciones]
    .sort((a, b) => a.cargoId.localeCompare(b.cargoId))
    .map(({ cargoId, monto }) => [cargoId, aCentavos(monto)]);

function anticipoCanonico({ anticipo }: PeticionDePagoEnCaja) {
  if (!anticipo) return null;
  const { naturaleza, referenciaDeContrato, fechaPactadaDePrestacion, autorizacionFel, serie, numero } = anticipo;
  const textos = [referenciaDeContrato, fechaPactadaDePrestacion, autorizacionFel, serie, numero];
  return [naturaleza, ...textos.map(limpio)];
}

/**
 * El sha-256 de lo pedido en un pago en caja, en forma canónica (§4.7): con la misma clave, el mismo contenido y el
 * mismo usuario, un reintento responde los recibos ya emitidos.
 */
export function huellaDelPago(pedido: PeticionDePagoEnCaja): string {
  const contenido = [
    pedido.turnoId,
    pedido.clienteId,
    pedido.medioId,
    aCentavos(pedido.monto),
    limpio(pedido.referencia),
    limpio(pedido.bancoDelCheque),
    aplicacionesCanonicas(pedido),
    pedido.claseDelSaldoAFavor ?? null,
    anticipoCanonico(pedido),
  ];
  return createHash('sha256').update(JSON.stringify(contenido)).digest('hex');
}
