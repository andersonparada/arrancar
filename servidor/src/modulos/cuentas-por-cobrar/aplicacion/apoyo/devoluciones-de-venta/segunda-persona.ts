import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { pideSegundaPersona } from '../../../dominio/dinero-de-una-devolucion.js';
import type { SolicitudDeDevolucionDeVenta } from '../../dto/devolucion-de-venta.dto.js';
import { autorizarAnulacion } from '../autorizaciones/autorizar-anulacion.js';
import type { DependenciasDeDevolverVenta } from './dependencias.js';
import { huellaDeLaDevolucion } from './huella.js';
import type { PlanDeDevolucion } from './preparador.js';

export interface SegundaPersonaPorRevisar {
  operador: Operador;
  solicitud: SolicitudDeDevolucionDeVenta;
  plan: PlanDeDevolucion;
  hoy: string;
  /** Terminar una devolución o entregar dinero fuera de plazo siempre la pide. */
  siempre?: boolean;
}

/**
 * Se pide por lo acumulado devuelto de la venta (así no se evade en partes), por el plazo vencido o por entregar con un
 * medio distinto del que se usó para pagar.
 */
export async function exigeSegundaPersona(
  dependencias: DependenciasDeDevolverVenta,
  { operador, solicitud, plan, hoy }: SegundaPersonaPorRevisar,
): Promise<boolean> {
  // Declarar una pérdida la aprueba otra persona, como la merma de una venta anulada.
  if (plan.filas.some((fila) => fila.destinoDeReceta === 'perdido')) return true;
  const controles = await dependencias.controles.de(operador);
  const vigentes = await dependencias.devolucionesDeVenta.vigentesDeLaVenta(plan.venta.id);
  const { medio, pagos, venta } = plan;
  return pideSegundaPersona({
    acumuladoCentavos: vigentes.reduce((suma, v) => suma + v.totalCentavos, plan.totalCentavos),
    umbralCentavos: aCentavos(controles.montoDeDevolucionSinAutorizacion),
    diasParaAceptar: controles.diasParaAceptarDevoluciones,
    fechaDeLaVenta: venta.fecha,
    hoy,
    otroMedio: medio !== null && pagos.length > 0 && !pagos.some((pago) => pago.medioId === solicitud.medioId),
  });
}

/**
 * Gasta la autorización de la segunda persona, si hace falta. @returns quién autorizó, o nulo si no hizo falta.
 * @throws AutorizacionRequerida, AutorizacionInvalida, AutorizacionRechazada o AutorizadorSinPermiso.
 */
export async function autorizarDevolucion(
  dependencias: DependenciasDeDevolverVenta,
  revision: SegundaPersonaPorRevisar,
): Promise<string | null> {
  if (!revision.siempre && !(await exigeSegundaPersona(dependencias, revision))) return null;
  const { operador, solicitud, plan } = revision;
  const { venta, totalCentavos, reparto, medio } = plan;
  return autorizarAnulacion(dependencias, {
    ...{ operador, accion: 'devolver_venta', referencia: venta.id, montoEnCentavos: totalCentavos },
    huella: huellaDeLaDevolucion(solicitud, {
      totalCentavos,
      reparto,
      medioId: medio?.id ?? null,
    }),
    caja: { id: venta.cajaId, clase: venta.claseDeCaja },
    autorizacionId: solicitud.autorizacionId ?? null,
    permisoDelPasado: null,
  });
}
