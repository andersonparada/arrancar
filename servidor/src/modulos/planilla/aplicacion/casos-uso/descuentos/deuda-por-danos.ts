import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { PublicadorEventos } from '../../../../core/compartido/aplicacion/publicador-eventos.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import {
  DeudaPorDanosAnuladaEnPlanilla,
  DeudaPorDanosRegistradaEnPlanilla,
} from '../../../dominio/eventos-de-descuento.js';
import type { DescuentoDto } from '../../dto/descuento.dto.js';
import type { ConsultasDeDescuentos } from '../../puertos/puertos-de-descuentos.js';

export interface DependenciasDeDeudaPorDanos {
  eventos: PublicadorEventos;
  reloj: Reloj;
  consultas: Pick<ConsultasDeDescuentos, 'terceroDelTrabajador'>;
}

/**
 * Publica `planilla.deuda_registrada` por una deuda por daños nueva o por lo que se le sube (`aumentoCentavos`); las demás
 * deudas no hacen nada. Todas sus partidas tienen como origen el descuento, para poder reversarlas juntas. Dentro de la
 * transacción de quien la registra o la corrige.
 */
export async function informarDeudaPorDanos(
  { eventos, reloj, consultas }: DependenciasDeDeudaPorDanos,
  datos: { operador: Operador; descuento: DescuentoDto; montoCentavos: number },
): Promise<void> {
  const { operador, descuento, montoCentavos } = datos;
  if (descuento.subtipoDeDeuda !== 'danos' || montoCentavos <= 0) return;
  const terceroId = await consultas.terceroDelTrabajador(descuento.trabajadorId);
  if (terceroId === null) throw new RecursoNoEncontrado('El trabajador');
  await eventos.publicar([
    new DeudaPorDanosRegistradaEnPlanilla({
      empresaId: operador.empresaId,
      descuentoId: descuento.id,
      terceroId,
      fecha: await reloj.hoy(operador),
      montoCentavos,
    }),
  ]);
}

/** Publica `planilla.deuda_anulada` al anular por error una deuda por daños: se reversan su alta y sus aumentos. */
export async function informarAnulacionDeDeuda(
  { eventos, reloj }: DependenciasDeDeudaPorDanos,
  datos: { operador: Operador; descuento: DescuentoDto },
): Promise<void> {
  const { operador, descuento } = datos;
  if (descuento.subtipoDeDeuda !== 'danos') return;
  await eventos.publicar([
    new DeudaPorDanosAnuladaEnPlanilla({
      empresaId: operador.empresaId,
      descuentoId: descuento.id,
      fecha: await reloj.hoy(operador),
    }),
  ]);
}
