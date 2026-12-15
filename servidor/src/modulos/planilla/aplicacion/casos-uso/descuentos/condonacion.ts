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

/**
 * Terminar un anticipo o una deuda con el patrono que todavía tiene saldo lo condona (§31.3): pide
 * `planilla.anticipos.condonar` y, con `bloquear`, que no lo haga quien lo registró ni quien lo pagó; con `avisar` se
 * permite con el aviso `condona_quien_registro`. Sin saldo no se exige nada.
 * @throws CondonarSinPermiso, QuienRegistroOPagoNoCondona
 */
export async function exigirCondonacionPermitida(datos: {
  descuento: DescuentoDto;
  vista: VistaDeDescuentos;
  usuarioId: string;
  separacion: () => Promise<SeparacionDeAnticipos>;
}): Promise<AvisoDePago[]> {
  const { descuento, vista, usuarioId } = datos;
  if (saldoCondonado(descuento) === 0) return [];
  if (!vista.condonarAnticipos) throw new CondonarSinPermiso();
  const esQuienLoHizo = descuento.registradoPor === usuarioId || descuento.pagadoPor === usuarioId;
  if (!esQuienLoHizo) return [];
  if ((await datos.separacion()) === 'bloquear') throw new QuienRegistroOPagoNoCondona();
  return [
    { codigo: 'condona_quien_registro', detalle: 'Usted registró o pagó este anticipo y también condona su saldo' },
  ];
}
