import type { LineaDeSaldoDeAuxiliar } from '../../../../core/contratos/contabilidad.contratos.js';
import { montoLegible } from '../../../../core/compartido/dominio/monto-legible.js';
import type { PendienteDeCapitalizar } from '../../puertos/puente-de-compras.js';

/**
 * La línea de la puente de compras de activos; todo es posterior a la carga inicial. En la apertura, con saldo cero no se
 * envía; en la cuadratura va siempre, para que un saldo contable sin respaldo se vea.
 */
export function lineasDeLaPuente(
  { saldoCentavos }: PendienteDeCapitalizar,
  { aunEnCero = false } = {},
): LineaDeSaldoDeAuxiliar[] {
  if (saldoCentavos === 0 && !aunEnCero) return [];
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

const enQuetzales = (centavos: number) => montoLegible(centavos / 100);
const legible = ({ montoCentavos }: Grupo) => enQuetzales(montoCentavos);

const comprasPendientes = (grupo: Grupo) =>
  `Hay ${grupo.cantidad === 1 ? '1 compra' : `${grupo.cantidad} compras`} de activos sin capitalizar antes del inicio, ` +
  `por ${legible(grupo)}.`;

const notasSinAplicar = ({ cantidad }: Grupo) =>
  cantidad === 1 ? '1 nota de crédito' : `${cantidad} notas de crédito`;

const consejoDeDescartar = ({ cantidad }: Grupo) =>
  `${cantidad === 1 ? 'Si' : 'Si alguna'} ya está en los saldos iniciales o es un gasto, ` +
  'descártela antes de armar la apertura.';

/** Compras y notas van por separado para que los montos expliquen la línea. */
function avisoDeLoPendiente({ compras, notas }: PendienteDeCapitalizar): string[] {
  if (compras.cantidad > 0) {
    const tambien =
      notas.cantidad > 0 ? ` También hay ${notasSinAplicar(notas)} sin aplicar, por ${legible(notas)}.` : '';
    return [`${comprasPendientes(compras)} ${consejoDeDescartar(compras)}${tambien}`];
  }
  if (notas.cantidad === 0) return [];
  return [`Hay ${notasSinAplicar(notas)} de activos sin aplicar antes del inicio, por ${legible(notas)}.`];
}

/** Lo que la línea lleva y no explican las compras menos las notas: se cancela con su propia partida. */
function avisoDeCostosSinCompra({ saldoCentavos, compras, notas }: PendienteDeCapitalizar): string[] {
  const diferencia = Math.abs(saldoCentavos - (compras.montoCentavos - notas.montoCentavos));
  if (diferencia === 0) return [];
  return [
    `La línea incluye ${enQuetzales(diferencia)} de costos capitalizados antes del ` +
      'inicio cuya compra ya no suma en la puente (factura posterior o anulada, o línea descartada o llevada a bien ' +
      'de control). Se cancela con la partida de la factura o de la anulación del costo; no la corrija a mano.',
  ];
}

/** No bloquean. */
export const avisosDeLaPuente = (pendiente: PendienteDeCapitalizar): string[] => [
  ...avisoDeLoPendiente(pendiente),
  ...avisoDeCostosSinCompra(pendiente),
];
