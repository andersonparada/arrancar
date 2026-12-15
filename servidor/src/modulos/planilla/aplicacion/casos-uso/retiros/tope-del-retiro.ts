import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { RetiroPasaDelTope } from '../../../dominio/pagos/errores-de-pago.js';
import type { DependenciasDePagos } from '../pagos/dependencias-de-pagos.js';

/** Lo que aún se puede retirar: lo aprobado y pendiente de pago menos lo que otros retiros abiertos no han repartido. */
export function disponibleParaRetirar(porPagarCentavos: number, sinRepartirCentavos: number): number {
  return porPagarCentavos - sinRepartirCentavos;
}

/**
 * Con `planilla.retiros.tope` en `por_pagar`, lo retirado no pasa de los netos de los recibos aprobados y pendientes de
 * pago, menos lo que los retiros abiertos aún no reparten: la aprobación de la planilla respalda el retiro. Los recibos
 * quedan bloqueados mientras se calcula. Con `sin_tope` no se revisa nada.
 * @throws RetiroPasaDelTope
 */
export async function exigirTopeDelRetiro(
  dependencias: Pick<DependenciasDePagos, 'politicas' | 'consultas'>,
  datos: { operador: Operador; montoCentavos: number },
): Promise<void> {
  if ((await dependencias.politicas.topeDeRetiros(datos.operador)) === 'sin_tope') return;
  const { consultas } = dependencias;
  const porPagar = await consultas.netoPorPagarAprobado();
  const sinRepartir = await consultas.sinRepartirEnRetirosAbiertos();
  if (datos.montoCentavos > disponibleParaRetirar(porPagar, sinRepartir)) throw new RetiroPasaDelTope();
}
