import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { esCondonable, type CausaDelCierre } from '../../../dominio/datos-de-descuento.js';
import { QuienRegistroOPagoNoCondona } from '../../../dominio/errores-de-descuento.js';
import { participoEnElDescuento } from '../../../dominio/separacion-de-funciones.js';
import type { AvisoDePago } from '../../../dominio/pagos/avisos-de-pago.js';
import type { DescuentoDto, VistaDeDescuentos } from '../../dto/descuento.dto.js';
import { CondonarSinPermiso } from './errores-de-anticipos.js';
import type { SeparacionDeAnticipos } from './separacion-del-anticipo.js';

/** Lo que quedaría sin cobrar si se termina ahora (centavos): solo anticipos y deudas con el patrono con saldo. */
export function saldoCondonado(descuento: Pick<DescuentoDto, 'clase' | 'saldo'>): number {
  if (!esCondonable(descuento.clase) || descuento.saldo === null) return 0;
  return Math.max(0, aCentavos(descuento.saldo));
}

/**
 * Una fila condonable sin monto total (de antes de la regla o llegada por otra vía): el saldo no se conoce y se falla
 * cerrado, tratando el cierre como condonar (§31.6 2).
 */
export const saldoDesconocido = (descuento: Pick<DescuentoDto, 'clase' | 'saldo'>): boolean =>
  esCondonable(descuento.clase) && descuento.saldo === null;

/** La causa de terminar a mano: `condonacion` si deja saldo sin cobrar (o desconocido); `manual` si no hay nada que perdonar. */
export const causaDelCierreManual = (descuento: Pick<DescuentoDto, 'clase' | 'saldo'>): CausaDelCierre =>
  saldoDesconocido(descuento) || saldoCondonado(descuento) > 0 ? 'condonacion' : 'manual';

export type TratamientoDeCondonacion = 'ingreso_afecto_en_planilla' | 'solo_avisar';

/** Aviso que acompaña a toda condonación: dice lo que Planilla hizo según el tratamiento aplicado (§37.18, decisión 5). */
const DETALLE_DE_CONDONACION: Record<TratamientoDeCondonacion, string> = {
  ingreso_afecto_en_planilla:
    'Lo condonado se agregará solo como ingreso afecto en la próxima planilla o en el finiquito. No lo agregue a mano',
  solo_avisar:
    'El saldo condonado puede considerarse salario afecto a IGSS e ISR. Consulte a su contador; si corresponde, inclúyalo como ingreso afecto en la próxima planilla',
};

/** En una deuda por daños ya aceptada o sentenciada, perdonar se parece más a un beneficio (§37.15). */
const NOTA_DE_DANOS =
  '. Si el daño ya estaba aceptado por escrito o en sentencia, perdonarlo se parece más a un beneficio: lo decide su contador';

function avisoDeCondonacionDe(descuento: DescuentoDto, tratamiento: TratamientoDeCondonacion): AvisoDePago {
  const nota = descuento.subtipoDeDeuda === 'danos' ? NOTA_DE_DANOS : '';
  // Sin saldo conocido no hay monto que agregar: la planilla no pone nada y lo decide el contador.
  const aplicado = saldoDesconocido(descuento) ? 'solo_avisar' : tratamiento;
  return { codigo: 'condonacion_puede_ser_salario', detalle: DETALLE_DE_CONDONACION[aplicado] + nota };
}

const AVISO_QUIEN_LO_HIZO: AvisoDePago = {
  codigo: 'condona_quien_registro',
  detalle: 'Usted registró, pagó o entregó este anticipo y también condona su saldo',
};

/** Lo que se deja de cobrar es mayor que cero o, sin un monto dicho, el saldo se desconoce (§31.6 2). */
function condonaAlgo(datos: { descuento: DescuentoDto; condonadoCentavos?: number }): boolean {
  if (datos.condonadoCentavos !== undefined) return datos.condonadoCentavos > 0;
  return saldoDesconocido(datos.descuento) || saldoCondonado(datos.descuento) > 0;
}

/**
 * Condonar un saldo (terminar o anular un anticipo ya entregado, bajar el monto total de uno vigente o de una deuda con
 * el patrono, o terminar o anular una deuda con saldo) pide
 * `planilla.anticipos.condonar` y, con `bloquear`, que no lo haga quien lo registró ni quien lo pagó, asignó o entregó; con `avisar` se
 * permite con el aviso `condona_quien_registro`. Toda condonación avisa `condonacion_puede_ser_salario`. Sin saldo no se
 * exige nada.
 * @throws CondonarSinPermiso, QuienRegistroOPagoNoCondona
 */
export async function exigirCondonacionPermitida(datos: {
  descuento: DescuentoDto;
  vista: VistaDeDescuentos;
  usuarioId: string;
  separacion: () => Promise<SeparacionDeAnticipos>;
  tratamiento: (esPorDanos: boolean) => Promise<TratamientoDeCondonacion>;
  /** Lo que se deja de cobrar si no es el saldo (bajar el monto total al editar, §31.5 2). */
  condonadoCentavos?: number;
}): Promise<AvisoDePago[]> {
  const { descuento, vista, usuarioId } = datos;
  if (!condonaAlgo(datos)) return [];
  if (!vista.condonarAnticipos) throw new CondonarSinPermiso();
  const esQuienLoHizo = participoEnElDescuento(descuento, usuarioId);
  const tratamiento = await datos.tratamiento(descuento.subtipoDeDeuda === 'danos');
  const aviso = avisoDeCondonacionDe(descuento, tratamiento);
  if (!esQuienLoHizo) return [aviso];
  if ((await datos.separacion()) === 'bloquear') throw new QuienRegistroOPagoNoCondona();
  return [AVISO_QUIEN_LO_HIZO, aviso];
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

/** La entrada de auditoría `anterior`: el descuento como estaba y, si condona, el saldo condonado o `saldoDesconocido`. */
export function anteriorConSaldoCondonado(
  antes: DescuentoDto,
  condonadoCentavos?: number,
): DescuentoDto & { saldoCondonadoCentavos?: number; saldoDesconocido?: true } {
  if (condonadoCentavos === undefined && saldoDesconocido(antes)) return { ...antes, saldoDesconocido: true };
  const condonado = condonadoCentavos ?? saldoCondonado(antes);
  return condonado > 0 ? { ...antes, saldoCondonadoCentavos: condonado } : antes;
}
