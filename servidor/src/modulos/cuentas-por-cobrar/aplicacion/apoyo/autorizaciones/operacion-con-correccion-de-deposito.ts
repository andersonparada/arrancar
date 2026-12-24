import { AccesoDenegado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { PermisosDeUsuario } from '../../../../core/identidad/aplicacion/puertos/contextos-vecinos.js';
import { OperacionDeAutorizacionIncompleta } from '../../../dominio/errores-de-autorizaciones.js';
import type { SolicitudDeAutorizacion } from '../../dto/autorizacion.dto.js';
import { cajaDirectaDe, puedeCorregirDepositos } from '../depositos-de-efectivo/autorizar-correccion.js';
import { prepararCorreccion, type PiezasDeCorreccion } from '../depositos-de-efectivo/preparar-correccion.js';
import type { ConsultasDeCajas } from '../../puertos/puertos-de-cajas.js';

/**
 * De la corrección de un depósito no vale la huella ni el monto del navegador: el servidor los saca de la corrección tal
 * como se va a hacer. Medirla responde con cifras del dinero guardado, así que quien la pide necesita poder corregir.
 * @throws AccesoDenegado si quien pide no puede anular depósitos y depositar.
 * @throws OperacionDeAutorizacionIncompleta si falta la corrección o la caja no es la venta directa.
 */
export async function conLaCorreccionDeDeposito(
  piezas: PiezasDeCorreccion & { cajas: Pick<ConsultasDeCajas, 'listar'>; permisosDeUsuario: PermisosDeUsuario },
  operador: Operador,
  solicitud: SolicitudDeAutorizacion,
): Promise<SolicitudDeAutorizacion> {
  const pedida = solicitud.correccionDeDeposito;
  if (solicitud.accion !== 'corregir_deposito') return solicitud;
  if (!operador.esSuperacceso) {
    const suyos = await piezas.permisosDeUsuario.enCuenta(operador.usuarioId, operador.cuentaId);
    if (!puedeCorregirDepositos(suyos)) throw new AccesoDenegado();
  }
  if (!pedida || solicitud.cajaId !== (await cajaDirectaDe(piezas.cajas)).id) {
    throw new OperacionDeAutorizacionIncompleta();
  }
  const { depositoId, ...pedido } = pedida;
  const plan = await prepararCorreccion(piezas, operador, { id: depositoId, pedido });
  const monto = deCentavos(plan.calculado.totalDeRecibosCentavos);
  return { ...solicitud, monto, hashDeOperacion: plan.hash };
}
