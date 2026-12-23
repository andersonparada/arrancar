import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { RetiroPasaDelTope } from '../../../dominio/pagos/errores-de-pago.js';
import type { DependenciasDePagos } from '../pagos/dependencias-de-pagos.js';

/** Lo que aún se puede retirar: lo aprobado y pendiente de pago menos lo que otros retiros abiertos no han repartido. */
export function disponibleParaRetirar(porPagarCentavos: number, sinRepartirCentavos: number): number {
  return porPagarCentavos - sinRepartirCentavos;
}

export const SOLO_CABE_CON_ANTICIPOS_PROPIOS =
  'El monto pasa de lo que se puede retirar. No se cuentan los anticipos que registró usted o el custodio: pida a otra ' +
  'persona que abra el retiro o elija otro custodio';

/**
 * Con `planilla.retiros.tope` en `por_pagar`, lo retirado no pasa de los netos de los recibos aprobados y pendientes de
 * pago más los anticipos por pagar sin asignar, menos lo que los retiros abiertos aún no reparten. Los recibos y anticipos
 * quedan bloqueados mientras se calcula. `sinContarDe` son quienes, con la separación de funciones bloqueando, no pueden
 * respaldar el retiro con anticipos que ellos registraron (§37.29, 1). Con `sin_tope` no se revisa nada.
 * @throws RetiroPasaDelTope
 */
export async function exigirTopeDelRetiro(
  dependencias: Pick<DependenciasDePagos, 'politicas' | 'consultas'>,
  datos: { operador: Operador; montoCentavos: number; sinContarDe: readonly string[] },
): Promise<void> {
  if ((await dependencias.politicas.topeDeRetiros(datos.operador)) === 'sin_tope') return;
  const { consultas } = dependencias;
  const porPagar = await consultas.netoPorPagarAprobado();
  const sinRepartir = await consultas.sinRepartirEnRetirosAbiertos();
  const disponible = disponibleParaRetirar(porPagar, sinRepartir);
  if (datos.montoCentavos > disponible) throw new RetiroPasaDelTope();
  if (datos.sinContarDe.length === 0) return;
  const propios = await consultas.anticiposPorPagarRegistradosPor(datos.sinContarDe);
  if (datos.montoCentavos > disponible - propios) throw new RetiroPasaDelTope(SOLO_CABE_CON_ANTICIPOS_PROPIOS);
}
