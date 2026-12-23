import type { LineaDeSaldoDeAuxiliar } from '../../../../core/contratos/contabilidad.contratos.js';
import { montoLegible } from '../../../../core/compartido/dominio/monto-legible.js';
import type { PendienteDeCapitalizar } from '../../puertos/puente-de-compras.js';

/** La línea de la puente de compras de activos; con saldo cero no se envía. Todo es posterior a la carga inicial. */
export function lineasDeLaPuente({ saldoCentavos }: PendienteDeCapitalizar): LineaDeSaldoDeAuxiliar[] {
  if (saldoCentavos === 0) return [];
  return [
    {
      rol: 'puente_compras_de_activos',
      llave: null,
      terceroId: null,
      montoCentavos: saldoCentavos,
      cargaInicialCentavos: 0,
      etiqueta: 'Compras de activos por capitalizar',
    },
  ];
}

type Grupo = PendienteDeCapitalizar['compras'];

const legible = ({ montoCentavos }: Grupo) => montoLegible(montoCentavos / 100);

const comprasPendientes = (grupo: Grupo) =>
  `Hay ${grupo.cantidad === 1 ? '1 compra' : `${grupo.cantidad} compras`} de activos sin capitalizar antes del inicio, ` +
  `por ${legible(grupo)}.`;

const notasSinAplicar = ({ cantidad }: Grupo) =>
  cantidad === 1 ? '1 nota de crédito' : `${cantidad} notas de crédito`;

/** Compras y notas van por separado para que los montos expliquen la línea. No bloquea. */
export function avisosDeLaPuente({ compras, notas }: PendienteDeCapitalizar): string[] {
  if (compras.cantidad > 0) {
    const tambien =
      notas.cantidad > 0 ? ` También hay ${notasSinAplicar(notas)} sin aplicar, por ${legible(notas)}.` : '';
    return [comprasPendientes(compras) + tambien];
  }
  if (notas.cantidad === 0) return [];
  return [`Hay ${notasSinAplicar(notas)} de activos sin aplicar antes del inicio, por ${legible(notas)}.`];
}
