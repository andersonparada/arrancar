import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { PublicadorEventos } from '../../../../core/compartido/aplicacion/publicador-eventos.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { DeudaPorDanosRegistradaEnPlanilla } from '../../../dominio/eventos-de-descuento.js';
import type { DescuentoDto } from '../../dto/descuento.dto.js';
import type { ConsultasDeDescuentos } from '../../puertos/puertos-de-descuentos.js';

export interface DependenciasDeDeudaPorDanos {
  eventos: PublicadorEventos;
  reloj: Reloj;
  consultas: Pick<ConsultasDeDescuentos, 'terceroDelTrabajador'>;
}

/**
 * Publica `planilla.deuda_registrada` por una deuda por daños nueva o por lo que se le sube (`aumentoCentavos`); las demás
 * deudas no hacen nada. Dentro de la transacción de quien la registra o la corrige.
 */
export async function informarDeudaPorDanos(
  { eventos, reloj, consultas }: DependenciasDeDeudaPorDanos,
  datos: { operador: Operador; descuento: DescuentoDto; montoCentavos: number; esAumento: boolean },
): Promise<void> {
  const { operador, descuento, montoCentavos, esAumento } = datos;
  if (descuento.subtipoDeDeuda !== 'danos' || montoCentavos <= 0) return;
  const terceroId = await consultas.terceroDelTrabajador(descuento.trabajadorId);
  if (terceroId === null) throw new RecursoNoEncontrado('El trabajador');
  await eventos.publicar([
    new DeudaPorDanosRegistradaEnPlanilla({
      empresaId: operador.empresaId,
      descuentoId: descuento.id,
      documentoId: esAumento ? Identificador.nuevo().valor : descuento.id,
      terceroId,
      fecha: await reloj.hoy(operador),
      montoCentavos,
    }),
  ]);
}
