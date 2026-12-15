import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { esCondonable } from '../../../dominio/datos-de-descuento.js';
import { QuienRegistroOPagoNoCondona } from '../../../dominio/errores-de-descuento.js';
import type { AvisoDePago } from '../../../dominio/pagos/avisos-de-pago.js';
import type { DescuentoDto, VistaDeDescuentos } from '../../dto/descuento.dto.js';
import { CondonarSinPermiso } from './errores-de-anticipos.js';
import type { SeparacionDeAnticipos } from './separacion-del-anticipo.js';

/** Lo que quedaría sin cobrar si se termina ahora (centavos): solo anticipos y deudas con el patrono con saldo. */
export function saldoCondonado(descuento: Pick<DescuentoDto, 'clase' | 'saldo'>): number {
  if (!esCondonable(descuento.clase) || descuento.saldo === null) return 0;
  return Math.max(0, aCentavos(descuento.saldo));
}

/** Aviso que acompaña a toda condonación mientras el contador no dicte el tratamiento (§31.4). */
export const AVISO_CONDONACION_PUEDE_SER_SALARIO: AvisoDePago = {
  codigo: 'condonacion_puede_ser_salario',
  detalle:
    'El saldo condonado puede considerarse salario afecto a IGSS e ISR. Consulte a su contador; si corresponde, inclúyalo como ingreso afecto en la próxima planilla',
};

const AVISO_QUIEN_LO_HIZO: AvisoDePago = {
  codigo: 'condona_quien_registro',
  detalle: 'Usted registró o pagó este anticipo y también condona su saldo',
};

/**
 * Condonar un saldo (terminar o anular un anticipo ya entregado, bajar el monto total de uno vigente o de una deuda con
 * el patrono, o terminar o anular una deuda con saldo) pide
 * `planilla.anticipos.condonar` y, con `bloquear`, que no lo haga quien lo registró ni quien lo pagó; con `avisar` se
 * permite con el aviso `condona_quien_registro`. Toda condonación avisa `condonacion_puede_ser_salario`. Sin saldo no se
 * exige nada.
 * @throws CondonarSinPermiso, QuienRegistroOPagoNoCondona
 */
export async function exigirCondonacionPermitida(datos: {
  descuento: DescuentoDto;
  vista: VistaDeDescuentos;
  usuarioId: string;
  separacion: () => Promise<SeparacionDeAnticipos>;
  /** Lo que se deja de cobrar si no es el saldo (bajar el monto total al editar, §31.5 2). */
  condonadoCentavos?: number;
}): Promise<AvisoDePago[]> {
  const { descuento, vista, usuarioId } = datos;
  if ((datos.condonadoCentavos ?? saldoCondonado(descuento)) === 0) return [];
  if (!vista.condonarAnticipos) throw new CondonarSinPermiso();
  const esQuienLoHizo = descuento.registradoPor === usuarioId || descuento.pagadoPor === usuarioId;
  if (!esQuienLoHizo) return [AVISO_CONDONACION_PUEDE_SER_SALARIO];
  if ((await datos.separacion()) === 'bloquear') throw new QuienRegistroOPagoNoCondona();
  return [AVISO_QUIEN_LO_HIZO, AVISO_CONDONACION_PUEDE_SER_SALARIO];
}

/**
 * Lo que se anula con dinero ya entregado sin Bancos que lo revierta, o una deuda con saldo, es condonar (§31.4 2 b). Se
 * decide por el estado y no por la forma de pago: un anticipo vigente sin movimiento de Bancos ya lo recibió el trabajador,
 * venga del formulario, de Excel o de `PagarAnticipo`; solo el `por_pagar` se anula libre (§31.5 1).
 */
export function anularCondona(descuento: Pick<DescuentoDto, 'clase' | 'estado' | 'movimientoId'>): boolean {
  if (descuento.clase === 'deuda_con_el_patrono') return true;
  return descuento.clase === 'anticipo' && descuento.estado === 'vigente' && descuento.movimientoId === null;
}

/** La entrada de auditoría `anterior`: el descuento como estaba y, si condona, el saldo condonado. */
export function anteriorConSaldoCondonado(
  antes: DescuentoDto,
  condonadoCentavos?: number,
): DescuentoDto & { saldoCondonadoCentavos?: number } {
  const condonado = condonadoCentavos ?? saldoCondonado(antes);
  return condonado > 0 ? { ...antes, saldoCondonadoCentavos: condonado } : antes;
}
