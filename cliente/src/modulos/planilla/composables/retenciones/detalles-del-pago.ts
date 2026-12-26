/** Lo que dice la ficha de un pago de lo retenido: sus datos, sus señales y los avisos que se pueden mostrar. */
import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import { formatearFecha, formatearFechaHora, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { AvisoDePago } from '../../servicios/pagos.tipos';
import type {
  EntregaDeRetencion,
  MedioRealDeRetencion,
  PagoDeRetencion,
  SenalDeAutorizacion,
} from '../../servicios/retenciones.tipos';

export const NOMBRES_DE_MEDIO_REAL: Record<MedioRealDeRetencion, string> = {
  efectivo: 'Efectivo',
  cheque: 'Cheque',
  transferencia: 'Transferencia',
};

export const NOMBRES_DE_ENTREGA_DE_PAGO: Record<EntregaDeRetencion, string> = {
  al_beneficiario: 'Al beneficiario',
  a_una_cuenta: 'A una cuenta',
  al_juzgado: 'Al juzgado',
};

/** Los que hablan de la partida del contador: sin Contabilidad no se nombra. */
const DE_CONTABILIDAD = ['salida_de_caja_por_pasar_al_banco', 'deshacer_la_partida_de_caja'];

export const avisosVisibles = (avisos: readonly AvisoDePago[], conContabilidad: boolean): AvisoDePago[] =>
  avisos.filter(({ codigo }) => conContabilidad || !DE_CONTABILIDAD.includes(codigo));

const comoSalio = ({ forma, medioReal }: PagoDeRetencion): string =>
  forma === 'transferencia' ? 'Transferencia bancaria' : NOMBRES_DE_MEDIO_REAL[medioReal ?? 'efectivo'];

const dato = (etiqueta: string, valor: string | null | undefined, largo = false): DetalleDeRegistro[] =>
  valor ? [{ etiqueta, valor, largo }] : [];

function delDestino(pago: PagoDeRetencion): DetalleDeRegistro[] {
  return [
    ...dato('Beneficiario', pago.beneficiario.nombre, true),
    ...dato('Se entregó', NOMBRES_DE_ENTREGA_DE_PAGO[pago.entrega]),
    ...dato('Quién recibe', pago.receptor, true),
    ...dato('Cuenta', pago.cuentaDeEntrega),
  ];
}

function deLaSalida(pago: PagoDeRetencion): DetalleDeRegistro[] {
  const comprobante = pago.comprobanteNumero
    ? `${pago.comprobanteNumero} del ${formatearFecha(pago.comprobanteFecha)}`
    : 'Sin anotar';
  return [
    ...dato('Fecha', formatearFecha(pago.fecha)),
    ...dato('Total', pago.monto === null ? null : formatearMonto(pago.monto)),
    ...dato('Cómo salió', comoSalio(pago)),
    ...dato('Pagó', pago.pagador),
    ...dato('Referencia', pago.referenciaDelMedio),
    ...dato('Comprobante', comprobante),
  ];
}

export function detallesDelPago(pago: PagoDeRetencion): DetalleDeRegistro[] {
  return [
    ...delDestino(pago),
    ...deLaSalida(pago),
    ...dato('Excepción a la separación de funciones', pago.motivoDeSeparacion, true),
    ...dato('Anulado el', pago.fechaDeAnulacion ? formatearFecha(pago.fechaDeAnulacion) : null),
    ...dato('Motivo de la anulación', pago.motivoDeAnulacion, true),
  ];
}

const POR_QUE: Record<SenalDeAutorizacion['por'], string> = {
  liberacion: 'Autorizó liberar el dinero',
  cambio_de_entrega: 'Autorizó el cambio de a quién se entrega',
};

/** «Autorizó liberar el dinero: Ana Paz, el 2 de… · usuario desde …». */
export function textoDeLaAutorizacion(senal: SenalDeAutorizacion): string {
  const partes = [
    `${POR_QUE[senal.por]}: ${senal.nombre ?? 'no consta'}, ${formatearFechaHora(senal.autorizadaEl)}`,
    senal.usuarioDesde ? `usuario creado el ${formatearFecha(senal.usuarioDesde)}` : null,
    senal.ultimoCambioDeContrasena
      ? `último cambio de contraseña el ${formatearFecha(senal.ultimoCambioDeContrasena)}`
      : null,
  ];
  return partes.filter(Boolean).join(' · ');
}

export const AVISO_DE_CONTRASENA =
  'Otra persona le puso la contraseña en los 30 días anteriores: confirme que de verdad fue él quien autorizó.';
