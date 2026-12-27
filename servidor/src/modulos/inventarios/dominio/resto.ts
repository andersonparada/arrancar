import type { CausaDeResto } from '../../core/contratos/inventarios-restos.contratos.js';
import { LineaSobrerrecibida } from './errores-de-recepcion.js';
import { CausaDeRestoNoAplica, MontoDeRestoInvalido, RestoNoDescartable } from './errores-de-restos.js';
import { consumidoDeLinea, esNotaDeCredito, pendienteDeLinea, type LineaDeCompra } from './linea-de-compra.js';

/** Las causas de un resto que se descarta solo (la compensación se pide eligiendo la nota). */
export type CausaDeRestoSuelta = Exclude<CausaDeResto, 'nota_de_credito'>;

/** La causa que la empresa trae marcada en pantalla; `ninguna` no marca ninguna. */
export type CausaDeRestoPropuesta = CausaDeRestoSuelta | 'ninguna';

type LineaConCausa = Pick<LineaDeCompra, 'tipoDeDocumento' | 'esInventario'>;

/**
 * Las causas que admite la línea: «ya está en los saldos iniciales» pide una línea marcada y una empresa con fecha de
 * inicio; «no llegará y no habrá nota», una factura.
 */
export function causasDelResto(linea: LineaConCausa, fechaDeInicio: string | null): CausaDeRestoSuelta[] {
  return [
    'gasto',
    ...(linea.esInventario && fechaDeInicio !== null ? (['saldos_iniciales'] as const) : []),
    ...(esNotaDeCredito(linea) ? [] : (['sin_soporte'] as const)),
  ];
}

/** Ya tiene algo recibido, aplicado o descartado como resto: lo que queda es un resto. */
export const esResto = (linea: LineaDeCompra): boolean => consumidoDeLinea(linea) !== 0n;

/** @throws RestoNoDescartable si la línea no está en la bandeja. */
function exigirEnLaBandeja(linea: LineaDeCompra): void {
  if (!linea.documentoVigente) throw new RestoNoDescartable('El documento de la línea está anulado en el libro.');
  if (linea.descartada) throw new RestoNoDescartable('La línea ya está descartada entera: devuélvala a la bandeja.');
  if (!linea.esInventario && !esNotaDeCredito(linea))
    throw new RestoNoDescartable('La línea no está marcada como inventario en el libro.');
}

/** @throws MontoDeRestoInvalido si no es positivo; LineaSobrerrecibida si pasa de lo pendiente de alguna línea. */
function exigirMonto(lineas: readonly LineaDeCompra[], montoCentavos: bigint): void {
  if (montoCentavos <= 0n) throw new MontoDeRestoInvalido();
  for (const linea of lineas)
    if (montoCentavos > pendienteDeLinea(linea)) throw new LineaSobrerrecibida(pendienteDeLinea(linea));
}

export interface RestoPedido {
  linea: LineaDeCompra;
  /** La línea de la nota de crédito que cubre el resto; solo en la compensación. */
  nota: LineaDeCompra | null;
  causa: CausaDeResto;
  montoCentavos: bigint;
  fechaDeInicio: string | null;
}

/** La nota solo cubre líneas de la factura que ella corrige: la tabla no lo impide. */
function exigirCompensacion(linea: LineaDeCompra, nota: LineaDeCompra): void {
  exigirEnLaBandeja(nota);
  if (esNotaDeCredito(linea) || !esNotaDeCredito(nota) || nota.documentoAfectadoId !== linea.documentoId)
    throw new RestoNoDescartable('La nota de crédito solo cubre líneas de la factura que ella corrige.');
}

/**
 * Se descarta como resto lo que falta de una línea con algo ya aplicado (sin eso se descarta la línea entera), o lo que
 * una nota de crédito cubre, aunque no se haya recibido nada.
 * @throws RestoNoDescartable, CausaDeRestoNoAplica, MontoDeRestoInvalido o LineaSobrerrecibida.
 */
export function exigirRestoValido({ linea, nota, causa, montoCentavos, fechaDeInicio }: RestoPedido): void {
  exigirEnLaBandeja(linea);
  if (causa === 'nota_de_credito') {
    if (!nota) throw new CausaDeRestoNoAplica('Elija la nota de crédito que cubre el resto.');
    exigirCompensacion(linea, nota);
  } else {
    if (nota || !causasDelResto(linea, fechaDeInicio).includes(causa)) throw new CausaDeRestoNoAplica();
    if (!esResto(linea))
      throw new RestoNoDescartable('A esta línea no se le ha aplicado nada: use «Descartar» para apartarla entera.');
  }
  exigirMonto(nota ? [linea, nota] : [linea], montoCentavos);
}
