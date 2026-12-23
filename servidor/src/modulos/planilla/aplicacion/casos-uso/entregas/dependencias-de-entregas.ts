import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { RetiroDePlanilla } from '../../../dominio/pagos/datos-de-pago.js';
import { exigirRetiroAbierto } from '../../../dominio/pagos/reglas-de-retiro.js';
import { CustodioRegistroElAnticipo, QuienRegistroNoEntregaElAnticipo } from '../../../dominio/errores-de-entrega.js';
import type { DescuentoDto } from '../../dto/descuento.dto.js';
import type {
  ConsultasDeDescuentos,
  PoliticasDeAnticipos,
  RepositorioDeDescuentos,
} from '../../puertos/puertos-de-descuentos.js';
import type { RepositorioDeEntregas } from '../../puertos/puertos-de-entregas.js';
import { descuentoBloqueado } from '../descuentos/dependencias-de-descuentos.js';
import { retiroParaModificar, type DependenciasDePagos } from '../pagos/dependencias-de-pagos.js';
import { entregasBloqueadas } from '../retiros/separacion-de-entregas.js';
import { DesgloseDelRetiro } from '../retiros/desglose-del-retiro.js';

/** Lo que usan los casos de uso de las entregas de anticipos desde un retiro. */
export type DependenciasDeEntregas = DependenciasDePagos & {
  entregas: RepositorioDeEntregas;
  descuentos: RepositorioDeDescuentos;
  consultasDeDescuentos: ConsultasDeDescuentos;
  politicasDeAnticipos: PoliticasDeAnticipos;
};

export interface AnticipoDelRetiro {
  retiroId: string;
  descuentoId: string;
}

/** Bloquea primero el retiro y después el anticipo, siempre en ese orden, para que no se traben entre sí (§37.20). */
export async function retiroYAnticipoParaModificar(
  dependencias: DependenciasDeEntregas,
  { retiroId, descuentoId }: AnticipoDelRetiro,
) {
  const retiro = await retiroParaModificar(dependencias.retiros, retiroId);
  exigirRetiroAbierto(retiro);
  const descuento = await descuentoBloqueado(dependencias.descuentos, descuentoId);
  const antes = await dependencias.consultasDeDescuentos.obtener(descuentoId);
  return { retiro, descuento, antes, montoCentavos: aCentavos(antes.montoTotal ?? '0') };
}

/**
 * Asignar y entregar son «pagar» (§37.29, 2). En los casos en que se bloquea, quien registró el anticipo no hace ninguna
 * de las dos, y tampoco sale por un retiro cuyo custodio lo registró (nadie más podría marcar esa entrega). Si no se
 * bloquea, devuelve que hay conflicto para dejar el aviso y el rastro.
 * @throws QuienRegistroNoPagaElAnticipo o CustodioRegistroElAnticipo
 */
export async function registroYPaga(
  dependencias: DependenciasDeEntregas,
  datos: { operador: Operador; antes: DescuentoDto; retiro: RetiroDePlanilla; accion: 'asignar' | 'entregar' },
): Promise<boolean> {
  const { operador, antes, retiro, accion } = datos;
  const propio = antes.registradoPor === operador.usuarioId;
  const delCustodio = antes.registradoPor !== null && antes.registradoPor === retiro.custodioUsuarioId;
  if (!propio && !delCustodio) return false;
  if (!(await entregasBloqueadas(dependencias, operador, retiro))) return propio;
  if (delCustodio && (accion === 'entregar' || !propio)) throw new CustodioRegistroElAnticipo();
  throw new QuienRegistroNoEntregaElAnticipo();
}

/** Lo asignado cambia el reparto por concepto del movimiento del retiro. */
export function fijarDesglose(dependencias: DependenciasDeEntregas, operador: Operador, retiro: RetiroDePlanilla) {
  return new DesgloseDelRetiro(dependencias).fijar(operador, retiro);
}
