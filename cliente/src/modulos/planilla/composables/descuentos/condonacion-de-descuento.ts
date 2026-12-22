import type { AvisoDePago } from '../../servicios/pagos.tipos';
import type { Descuento } from '../../servicios/descuentos.tipos';

/** Qué hace Planilla con lo perdonado (`planilla.anticipos.tratamiento_de_condonacion` y `…_de_danos`). */
export type TratamientoDeCondonacion = 'ingreso_afecto_en_planilla' | 'solo_avisar';

export interface TratamientosDeCondonacion {
  general: TratamientoDeCondonacion;
  danos: TratamientoDeCondonacion;
}

export const TRATAMIENTOS_POR_OMISION: TratamientosDeCondonacion = {
  general: 'ingreso_afecto_en_planilla',
  danos: 'solo_avisar',
};

/** La deuda por daños tiene su propia configuración. */
export const tratamientoDe = (
  descuento: Pick<Descuento, 'subtipoDeDeuda'>,
  tratamientos: TratamientosDeCondonacion,
): TratamientoDeCondonacion => (descuento.subtipoDeDeuda === 'danos' ? tratamientos.danos : tratamientos.general);

/** Lo que pasa con el saldo perdonado, en palabras de quien paga la planilla. */
export const QUE_PASA_CON_LO_PERDONADO: Record<TratamientoDeCondonacion, string> = {
  ingreso_afecto_en_planilla:
    'El sistema lo agrega en la próxima planilla como ingreso afecto a IGSS e ISR, con un descuento por el mismo monto: lo que la persona recibe baja solo por las cuotas y el impuesto, y la empresa paga además sus cuotas patronales. No lo agregue a mano.',
  solo_avisar:
    'El sistema no agrega nada a la planilla: queda un pendiente para su contador, que decide si es ingreso afecto a IGSS e ISR.',
};

/** Condonar una deuda de tienda es remuneración, no un descuento sobre la venta. */
export const NOTA_DE_LA_TIENDA = 'No se emite nota de crédito ni se rebaja el IVA de la venta de la tienda.';

/** Perdonar un daño ya aceptado por escrito o sentenciado se parece más a un beneficio (diseño §37.15). */
export const NOTA_DE_DANOS =
  'Si el daño ya estaba aceptado por escrito o en sentencia, perdonarlo se parece más a un beneficio: lo decide su contador.';

/** Lo que se explica de lo perdonado según de qué es la deuda. */
export function queSePerdona(
  { subtipoDeDeuda }: Pick<Descuento, 'subtipoDeDeuda'>,
  tratamiento: TratamientoDeCondonacion,
): string[] {
  const lineas = [QUE_PASA_CON_LO_PERDONADO[tratamiento]];
  if (subtipoDeDeuda === 'tienda_o_comisariato') lineas.push(NOTA_DE_LA_TIENDA);
  if (subtipoDeDeuda === 'danos') lineas.push(NOTA_DE_DANOS);
  return lineas;
}

const ES_CUENTA_POR_COBRAR: Descuento['clase'][] = ['anticipo', 'deuda_con_el_patrono'];
const SALIO_DE_BANCOS: Descuento['formaDePago'][] = ['transferencia', 'cheque'];

/**
 * ¿Cerrar así perdona el saldo? Terminar con saldo siempre; anular, una deuda, o un anticipo ya entregado que Bancos no
 * puede revertir (el que salió de Bancos se anula junto con su movimiento; el «por pagar» no se entregó).
 */
export function perdonaElSaldo(descuento: Descuento, accion: 'terminar' | 'anular'): boolean {
  if (!ES_CUENTA_POR_COBRAR.includes(descuento.clase) || Number(descuento.saldo ?? 0) <= 0) return false;
  if (accion === 'terminar' || descuento.clase === 'deuda_con_el_patrono') return true;
  return descuento.estado === 'vigente' && !SALIO_DE_BANCOS.includes(descuento.formaDePago);
}

/**
 * Con el ingreso afecto automático sobra el aviso «inclúyalo en la planilla»: seguirlo lo pondría dos veces. Lo demás se
 * muestra igual.
 */
export function advertenciasDeCondonacion(
  avisos: AvisoDePago[] | undefined,
  tratamiento: TratamientoDeCondonacion,
): AvisoDePago[] {
  return (avisos ?? []).map((aviso) =>
    aviso.codigo === 'condonacion_puede_ser_salario' && tratamiento === 'ingreso_afecto_en_planilla'
      ? {
          ...aviso,
          detalle: 'Lo perdonado se agrega como ingreso afecto en la próxima planilla. No lo agregue a mano.',
        }
      : aviso,
  );
}
