import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { EntregaAnterior } from '../../../dominio/descuento-programado.js';
import { AnticipoSoloDesdeAnticipos } from '../../../dominio/errores-de-carga-inicial.js';
import { DescuentoInvalido } from '../../../dominio/errores-de-descuento.js';
import { esFechaIso } from '../../../dominio/fecha-iso.js';
import type { AvisoDePago } from '../../../dominio/pagos/avisos-de-pago.js';
import type { SolicitudDeDescuento } from '../../dto/descuento.dto.js';
import type { InicioContable } from '../../puertos/puertos-de-descuentos.js';

export const AVISO_DE_CARGA_INICIAL: AvisoDePago = {
  codigo: 'cuadrar_con_la_apertura',
  detalle:
    'Anticipo cargado como saldo, sin salida de dinero: la suma de estos saldos debe cuadrar con las cuentas por cobrar a empleados de la apertura.',
};

const fallo = (mensaje: string) => new DescuentoInvalido(mensaje, { campo: 'fechaDeEntregaAnterior' });

/** La fecha es real, no futura y, con la contabilidad iniciada, anterior a su inicio. */
function exigirFecha(fecha: string, { hoy, inicio }: { hoy: string; inicio: string | null }): void {
  if (!esFechaIso(fecha) || fecha > hoy) throw fallo('La fecha de entrega no es válida o es futura.');
  if (inicio !== null && fecha >= inicio) {
    throw fallo('La entrega es posterior al inicio de la contabilidad. Regístrelo en Anticipos.');
  }
}

/**
 * Un anticipo solo entra por aquí como saldo inicial, con la fecha en que de verdad se entregó (distinta de la fecha en
 * que empieza el descuento) y, si se anotó, el vale. Lo demás no lleva esos datos.
 * @throws AnticipoSoloDesdeAnticipos o DescuentoInvalido.
 */
export async function entregaAnteriorDe(
  inicioContable: InicioContable,
  datos: { operador: Operador; solicitud: SolicitudDeDescuento; hoy: string },
): Promise<EntregaAnterior | null> {
  const { operador, solicitud, hoy } = datos;
  const { fechaDeEntregaAnterior: fecha, valeDeEntregaAnterior: vale = null } = solicitud;
  if (solicitud.clase !== 'anticipo') {
    if (fecha || vale) throw fallo('La fecha de entrega y el vale son solo de los anticipos.');
    return null;
  }
  if (!fecha) throw new AnticipoSoloDesdeAnticipos();
  exigirFecha(fecha, { hoy, inicio: await inicioContable.fecha(operador) });
  return { fecha, vale };
}
