import type { AvisoDePago } from '../../../dominio/pagos/avisos-de-pago.js';
import { enmascararCuenta } from '../../proyector-de-trabajadores.js';
import type { PagoDeRetencionDto } from '../../dto/pago-de-retencion.dto.js';
import type { VistaDeDescuentos } from '../../dto/descuento.dto.js';
import type { PagoRegistrado } from '../../puertos/puertos-de-pagos-de-retenciones.js';
import { cifraSegun } from './a-dto-de-retencion.js';

const SIN_EFECTIVO: AvisoDePago = {
  codigo: 'salida_de_caja_por_pasar_al_banco',
  detalle: 'El contador debe pasar esta salida de la caja a la cuenta de banco que corresponda.',
};

const esSalidaSinEfectivo = (pago: PagoRegistrado): boolean =>
  pago.forma === 'sin_banco' && pago.medioReal !== 'efectivo' && pago.estado === 'vigente';

function datosDelPago(pago: PagoRegistrado) {
  const { id, numero, anio, deEmbargo, estado, fecha, forma, movimientoId, medioReal, pagador } = pago;
  const { referenciaDelMedio, entrega, receptor, separacion, motivoDeSeparacion, coincidencias } = pago;
  return {
    ...{ id, numero, anio, deEmbargo, estado, fecha, forma, movimientoId, medioReal, pagador },
    ...{ referenciaDelMedio, entrega, receptor, separacion, motivoDeSeparacion, coincidencias },
  };
}

export function aPagoDeRetencionDto(
  pago: PagoRegistrado,
  { vista, avisos = [] }: { vista: VistaDeDescuentos; avisos?: AvisoDePago[] },
): PagoDeRetencionDto {
  const cifra = cifraSegun(vista.verMontos);
  const { comprobanteNumero, comprobanteFecha, fechaDeAnulacion, motivoDeAnulacion, cuentaDeEntrega } = pago;
  return {
    ...datosDelPago(pago),
    ...{ comprobanteNumero, comprobanteFecha, fechaDeAnulacion, motivoDeAnulacion },
    // El total de un pago con líneas que no se ven revelaría, por resta, lo retenido en otra localidad o grupo.
    monto: pago.incompleto ? null : cifra(pago.montoCentavos),
    incompleto: pago.incompleto,
    beneficiario: { id: pago.beneficiarioId, nombre: pago.beneficiarioNombre },
    cuentaDeEntrega: cuentaDeEntrega === null ? null : enmascararCuenta(cuentaDeEntrega),
    lineas: pago.renglones.map(({ lineaId, montoCentavos, autorizacionId }) => ({
      lineaId,
      monto: cifra(montoCentavos),
      liberada: autorizacionId !== null,
    })),
    avisos: esSalidaSinEfectivo(pago) ? [...avisos, SIN_EFECTIVO] : avisos,
    senales: null,
  };
}
