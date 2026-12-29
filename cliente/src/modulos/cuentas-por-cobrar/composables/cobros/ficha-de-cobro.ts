import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import { aCentavos } from '@/modulos/core/utilidades/conversion-de-montos';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import { NOMBRES_DE_ESTADO, NOMBRES_DE_FORMA, NOMBRES_DE_NATURALEZA } from '../../textos-de-cobros';
import type { CobroConDetalle, CobroResumen } from '../../servicios/tipos-de-cobros';
import { textoDelMedioConReferencia } from './lista-de-cobros';

const hayMonto = (monto: string): boolean => (aCentavos(monto) ?? 0) > 0;

/** Los datos del anticipo que se ven en la ficha, si el cobro lo es. */
function detallesDelAnticipo({ anticipo }: Pick<CobroResumen, 'anticipo'>): DetalleDeRegistro[] {
  if (!anticipo) return [];
  const detalles: DetalleDeRegistro[] = [
    { etiqueta: 'Anticipo por', valor: NOMBRES_DE_NATURALEZA[anticipo.naturaleza] },
  ];
  if (anticipo.referenciaDeContrato) detalles.push({ etiqueta: 'Contrato', valor: anticipo.referenciaDeContrato });
  if (anticipo.fechaPactadaDePrestacion) {
    detalles.push({ etiqueta: 'Fecha pactada', valor: formatearFecha(anticipo.fechaPactadaDePrestacion) });
  }
  if (anticipo.serie && anticipo.numero) {
    detalles.push({ etiqueta: 'Recibo de anticipo', valor: `${anticipo.serie}-${anticipo.numero}` });
  }
  return detalles;
}

/** La cuenta de apertura y la compensación no recibieron dinero: su monto se da por cobrado. */
function detallesDelMonto({ forma, monto, aplicado, referencia }: CobroResumen): DetalleDeRegistro[] {
  if (forma === 'cuenta_de_apertura' || forma === 'compensacion') {
    const numero = forma === 'compensacion' && referencia ? [{ etiqueta: 'Compensación', valor: referencia }] : [];
    return [...numero, { etiqueta: 'Monto dado por cobrado (sin dinero)', valor: formatearMonto(monto) }];
  }
  return [
    { etiqueta: 'Monto recibido', valor: formatearMonto(monto) },
    { etiqueta: 'Aplicado a facturas', valor: formatearMonto(aplicado) },
  ];
}

/** Cuándo y por qué se rechazó el cheque; el débito solo si se anotó o la empresa lleva cuentas bancarias. */
function detallesDelRechazo({ rechazo }: Pick<CobroResumen, 'rechazo'>, conBancos: boolean): DetalleDeRegistro[] {
  if (!rechazo) return [];
  return [
    { etiqueta: 'Rechazado el', valor: formatearFecha(rechazo.fecha) },
    { etiqueta: 'Motivo del rechazo', valor: rechazo.motivo },
    ...(conBancos || rechazo.movimientoId
      ? [{ etiqueta: 'Débito en el banco', valor: rechazo.movimientoId ? 'Anotado' : 'No se anotó' }]
      : []),
  ];
}

/** Quién autorizó un cobro directo que pasó del tope. */
function detallesDelTope({ autorizacionDelTope }: Pick<CobroConDetalle, 'autorizacionDelTope'>): DetalleDeRegistro[] {
  if (!autorizacionDelTope) return [];
  const { autorizadoPor, autoaprobada } = autorizacionDelTope;
  const quien = autorizadoPor ?? 'No consta';
  const valor = autoaprobada ? `${quien} (autoaprobado: nadie más podía autorizar)` : quien;
  return [{ etiqueta: 'Autorizó pasar el tope del cobro directo', valor }];
}

/** Los datos de la ficha de un cobro, ya con formato. */
export function detallesDeLaFicha(
  cobro: CobroResumen & Pick<CobroConDetalle, 'autorizacionDelTope'>,
  conBancos: boolean,
): DetalleDeRegistro[] {
  const detalles: DetalleDeRegistro[] = [
    { etiqueta: 'Cliente', valor: cobro.clienteNombre },
    { etiqueta: 'Fecha', valor: formatearFecha(cobro.fecha) },
    { etiqueta: 'Estado', valor: NOMBRES_DE_ESTADO[cobro.estado] },
    { etiqueta: 'Forma', valor: NOMBRES_DE_FORMA[cobro.forma] },
    { etiqueta: 'Medio', valor: textoDelMedioConReferencia(cobro) },
    ...detallesDelMonto(cobro),
  ];
  if (hayMonto(cobro.retenido)) detalles.push({ etiqueta: 'Retenciones', valor: formatearMonto(cobro.retenido) });
  if (hayMonto(cobro.devuelto))
    detalles.push({ etiqueta: 'Devuelto al cliente', valor: formatearMonto(cobro.devuelto) });
  if (hayMonto(cobro.saldoAFavor))
    detalles.push({ etiqueta: 'Queda a favor', valor: formatearMonto(cobro.saldoAFavor) });
  if (cobro.bancoDelCheque) detalles.push({ etiqueta: 'Banco del cheque', valor: cobro.bancoDelCheque });
  if (cobro.registradoPor) detalles.push({ etiqueta: 'Registrado por', valor: cobro.registradoPor });
  detalles.push(...detallesDelTope(cobro));
  return [...detalles, ...detallesDelRechazo(cobro, conBancos), ...detallesDelAnticipo(cobro)];
}

/** Los datos de la ficha y, al final, el depósito del efectivo si lo tiene. */
export const detallesConElDeposito = (
  cobro: CobroResumen & Pick<CobroConDetalle, 'autorizacionDelTope'>,
  conBancos: boolean,
  deposito: DetalleDeRegistro | null | undefined,
): DetalleDeRegistro[] => [...detallesDeLaFicha(cobro, conBancos), ...(deposito ? [deposito] : [])];
