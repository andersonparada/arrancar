import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { PublicadorEventos } from '../../../../core/compartido/aplicacion/publicador-eventos.js';
import { AnticipoPagado } from '../../../dominio/eventos-de-descuento.js';
import type { DescuentoDto } from '../../dto/descuento.dto.js';
import type { AnticipoPagadoPor } from './pagador-de-anticipos.js';

/** Publica `planilla.anticipo_pagado` dentro de la transacción del pago. */
export async function publicarAnticipoPagado(
  eventos: PublicadorEventos,
  datos: { operador: Operador; creado: DescuentoDto; pagado: AnticipoPagadoPor; montoCentavos: number },
): Promise<void> {
  const { operador, creado, pagado, montoCentavos } = datos;
  await eventos.publicar([
    new AnticipoPagado({
      empresaId: operador.empresaId,
      descuentoId: creado.id,
      trabajadorId: creado.trabajadorId,
      fecha: pagado.pago.fecha,
      forma: pagado.pago.forma,
      movimientoId: pagado.pago.movimientoId,
      montoCentavos,
    }),
  ]);
}
