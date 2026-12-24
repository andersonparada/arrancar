import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { DescuentoProgramado } from '../../../dominio/descuento-programado.js';
import {
  AnticipoConAbonos,
  AnticipoConCondonacion,
  AnticipoConReintegros,
} from '../../../dominio/errores-de-entrega.js';
import type { DescuentoDto } from '../../dto/descuento.dto.js';
import type { RepositorioDeCondonaciones } from '../../puertos/puertos-de-condonaciones.js';

/**
 * Un anticipo pagado por Bancos se reversa entero: no puede tener abonos, reintegros ni condonaciones, o el saldo del
 * trabajador no quedaría en cero.
 */
export async function exigirEntregaReversible(
  condonaciones: Pick<RepositorioDeCondonaciones, 'hayDe'>,
  antes: DescuentoDto,
): Promise<void> {
  if (antes.clase !== 'anticipo' || antes.movimientoId === null) return;
  if (aCentavos(antes.abonado ?? '0') > 0) throw new AnticipoConAbonos();
  if (aCentavos(antes.reintegrado ?? '0') > 0) throw new AnticipoConReintegros();
  if (await condonaciones.hayDe(antes.id)) throw new AnticipoConCondonacion();
}

/** La deuda anulada por error solo lleva la marca; la del anticipo ya trae lo que pasó con el dinero. */
export function marcarSiNoLoEsta(descuento: DescuentoProgramado): void {
  if (descuento.instantanea().porError) return;
  descuento.marcarErrorDeRegistro({ dineroDeLaCaja: null, corregidoEnDescuentoId: null });
}
