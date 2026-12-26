import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { numeroConAnio } from '../../../../core/compartido/dominio/numero-con-anio.js';
import { PagoDeRetencionInvalido } from '../../../dominio/embargos/errores-de-pago-de-retencion.js';
import type { PagoPreparado } from '../../../dominio/embargos/preparar-pago-de-retencion.js';
import { PagoSinBancoConBancosActivo } from '../../../dominio/pagos/errores-de-pago.js';
import { exigirPagador } from '../../../dominio/pagos/reglas-de-pago.js';
import type { DestinoDelPago, PagoPorRegistrar } from '../../puertos/puertos-de-pagos-de-retenciones.js';
import { exigirQuienAproboNoPaga } from '../pagos/doble-control.js';
import { exigirBancos } from '../pagos/dependencias-de-pagos.js';
import type { DependenciasDeRetenciones } from './dependencias-de-retenciones.js';

export interface SolicitudDePagoDeRetencion {
  /** Con ella, reintentar el mismo pedido devuelve lo ya hecho en vez de repetirlo. */
  claveDeIdempotencia?: string | undefined;
  /** De estas líneas se paga la parte sin disputa. */
  lineaIds: string[];
  /** Y de estas, lo liberado. */
  lineaIdsLiberadas?: string[] | undefined;
  /** Los traslados a una misma orden que se pagan; van solos. */
  reasignaciones?: string[] | undefined;
  forma: 'transferencia' | 'sin_banco';
  cuentaBancariaId?: string | null | undefined;
  medioReal?: 'efectivo' | 'cheque' | 'transferencia' | null | undefined;
  pagador?: string | null | undefined;
  referenciaDelMedio?: string | null | undefined;
  /** `AAAA-MM-DD`: hoy si falta; nunca futura. */
  fecha?: string | null | undefined;
  motivoDeSeparacion?: string | null | undefined;
  comprobante?: { numero: string; fecha: string } | null | undefined;
}

export type MedioDelPago = Pick<PagoPorRegistrar, 'forma' | 'medioReal' | 'pagador' | 'referenciaDelMedio'>;

/** Con Bancos encendido el dinero sale por banco: si no, se saltaría la nota de débito y su aprobación. */
export async function medioDelPago(
  { bancos }: Pick<DependenciasDeRetenciones, 'bancos'>,
  operador: Operador,
  solicitud: SolicitudDePagoDeRetencion,
): Promise<MedioDelPago> {
  if (solicitud.forma === 'transferencia') {
    await exigirBancos(bancos, operador);
    if (!solicitud.cuentaBancariaId) throw new PagoDeRetencionInvalido('Elija la cuenta bancaria de la que sale.');
    return { forma: 'transferencia', medioReal: null, pagador: null, referenciaDelMedio: null };
  }
  if (await bancos.estaActivo(operador)) throw new PagoSinBancoConBancosActivo();
  if (!solicitud.medioReal) throw new PagoDeRetencionInvalido('Indique cómo se entregó el dinero.');
  return {
    forma: 'sin_banco',
    medioReal: solicitud.medioReal,
    pagador: exigirPagador(solicitud.pagador),
    referenciaDelMedio: solicitud.referenciaDelMedio?.trim() || null,
  };
}

export interface DatosDeLaSalida {
  solicitud: SolicitudDePagoDeRetencion;
  preparado: PagoPreparado;
  destino: DestinoDelPago;
  reservado: { id: string; numero: number; anio: number };
  planillaIds: string[];
  fecha: string;
}

/**
 * La nota de débito. En un embargo lleva la referencia reservada y ningún nombre; en lo demás, el del tercero, y rige el
 * doble control de Bancos: quien aprobó la planilla no paga lo que Bancos haría aprobar.
 */
export async function ordenarLaNotaDeRetencion(
  dependencias: DependenciasDeRetenciones,
  operador: Operador,
  { solicitud, preparado, destino, reservado, planillaIds, fecha }: DatosDeLaSalida,
): Promise<{ movimientoId: string; avisos: string[] }> {
  const { montoCentavos, deEmbargo } = preparado;
  const beneficiario = deEmbargo ? destino.referencia! : destino.nombreDeHoy;
  const orden = { beneficiario, montoCentavos, fecha };
  if (!deEmbargo) {
    const decision = await dependencias.bancos.evaluarAprobacion(operador, { ...orden, tipo: 'nota_de_debito' });
    const recibos = planillaIds.map((planillaId) => ({ planillaId }));
    await exigirQuienAproboNoPaga(dependencias, { operador, recibos, decision });
  }
  return dependencias.bancos.registrarNota(operador, {
    ...orden,
    tipo: 'debito',
    cuentaBancariaId: solicitud.cuentaBancariaId!,
    documentoId: reservado.id,
    conceptos: [{ claveDeSistema: 'pago_de_retencion_a_tercero', montoCentavos }],
  });
}

/** El nombre del pago en lo que se muestra: «2026-0001». */
export const numeroDelPago = ({ numero, anio }: { numero: number; anio: number }): string =>
  numeroConAnio(numero, anio, '-');
