import { textoONulo } from '@/modulos/core/utilidades/edicion';
import type { OpcionBuscable } from '@/modulos/core/utilidades/busqueda-de-opciones';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type {
  CausaDeDescarte,
  ChequeAnulado,
  MedioDelPagoSustituto,
  NaturalezaDeDeuda,
  PagoSustitutoPosible,
  PeticionDeDescarte,
  PeticionDeReconocer,
  ProveedorElegible,
} from '../../servicios/tipos-de-cheques-anulados';
import type { TipoDeDocumento } from '../../servicios/tipos';
import { MODULOS_DE_PAGO_EN_EFECTIVO } from '../../textos-de-cheques-de-apertura';
import { errorDelMotivo } from '../reglas-de-acciones';

export interface EdicionDeReconocer {
  abierta: boolean;
  cheque: ChequeAnulado | null;
  proveedorId: string | null;
  naturaleza: NaturalezaDeDeuda | null;
  tipo: TipoDeDocumento;
  numero: string;
  observaciones: string;
}

export interface EdicionDeDescarte {
  abierta: boolean;
  cheque: ChequeAnulado | null;
  causa: CausaDeDescarte | null;
  motivo: string;
  medio: MedioDelPagoSustituto;
  movimientoDePagoId: string | null;
  moduloDelPago: string;
  documentoDelPagoId: string;
  proveedorId: string | null;
  naturaleza: NaturalezaDeDeuda | null;
  fecha: string;
}

export const reconocerVacio = (): EdicionDeReconocer => ({
  abierta: false,
  cheque: null,
  proveedorId: null,
  naturaleza: null,
  tipo: 'factura',
  numero: '',
  observaciones: '',
});

export const descarteVacio = (): EdicionDeDescarte => ({
  abierta: false,
  cheque: null,
  causa: null,
  motivo: '',
  medio: 'cuenta_bancaria',
  movimientoDePagoId: null,
  moduloDelPago: '',
  documentoDelPagoId: '',
  proveedorId: null,
  naturaleza: null,
  fecha: '',
});

/** Cómo se nombra un cheque en los textos: «Cheque 1024» o «Cheque sin número». */
export const nombreDelCheque = (cheque: ChequeAnulado): string =>
  cheque.numeroDeCheque ? `Cheque ${cheque.numeroDeCheque}` : 'Cheque sin número';

/** Los proveedores para elegir, por nombre; los inactivos al final y marcados. */
export function opcionesDeProveedoresElegibles(proveedores: readonly ProveedorElegible[]): OpcionBuscable<string>[] {
  return [...proveedores]
    .sort((a, b) => Number(!a.activo) - Number(!b.activo) || a.nombre.localeCompare(b.nombre, 'es'))
    .map((p) => ({ valor: p.id, texto: p.activo ? p.nombre : `${p.nombre} (inactivo)` }));
}

/** Los pagos de Bancos que pudieron pagar la deuda, con los del mismo beneficiario primero (como llegan). */
export function opcionesDePagosSustitutos(pagos: readonly PagoSustitutoPosible[]): OpcionBuscable<string>[] {
  return pagos.map((p) => {
    const que = p.tipo === 'cheque' ? 'Cheque' : 'Nota de débito';
    const numero = p.numero ? ` ${p.numero}` : '';
    const quien = p.beneficiario ?? 'sin beneficiario';
    const marca = p.delMismoBeneficiario ? 'Mismo beneficiario · ' : '';
    return {
      valor: p.movimientoId,
      texto: `${marca}${que}${numero} · ${formatearFecha(p.fecha)} · ${formatearMonto(p.monto)} · ${quien}`,
    };
  });
}

/** Si el pago elegido tiene otro monto que el cheque: es un aviso, no un bloqueo. */
export const montoDistinto = (pago: PagoSustitutoPosible | undefined, cheque: ChequeAnulado | null): boolean =>
  !!pago && !!cheque && Number(pago.monto) !== Number(cheque.monto);

/** Errores por campo antes de molestar al servidor; vacío si todo está bien. */
export function erroresDeReconocer(e: EdicionDeReconocer): Record<string, string> {
  const errores: Record<string, string> = {};
  if (!e.proveedorId) errores.proveedorId = 'Elija el proveedor. Si no aparece, regístrelo primero en Proveedores.';
  if (!e.naturaleza) errores.naturaleza = 'Elija qué es la deuda: proveedor, acreedor vario, remuneración o socio.';
  if (e.numero.trim().length > 50) errores.numero = 'Acórtelo a 50 caracteres o menos.';
  return errores;
}

export function pedidoDeReconocer(e: EdicionDeReconocer): PeticionDeReconocer {
  return {
    proveedorId: e.proveedorId as string,
    naturaleza: e.naturaleza as NaturalezaDeDeuda,
    tipo: e.tipo,
    numero: textoONulo(e.numero),
    observaciones: textoONulo(e.observaciones),
  };
}

function erroresDeLaPrescripcion(e: EdicionDeDescarte, hoy: string): Record<string, string> {
  const inverso = e.cheque?.fechaDelInverso ?? '';
  if (!e.fecha) return { fecha: 'Indique la fecha en que se cumplió el plazo.' };
  if (e.fecha < inverso || e.fecha > hoy)
    return { fecha: `Elija una fecha entre el ${formatearFecha(inverso)} (cuando se anuló el cheque) y hoy.` };
  return {};
}

function erroresDelPagoDoble(e: EdicionDeDescarte): Record<string, string> {
  return {
    ...(e.proveedorId ? {} : { proveedorId: 'Elija el proveedor al que se pagó dos veces.' }),
    ...(e.naturaleza ? {} : { naturaleza: 'Elija qué es la deuda.' }),
  };
}

function erroresDeLaCausa(e: EdicionDeDescarte, hoy: string): Record<string, string> {
  if (e.causa === 'prescrita') return erroresDeLaPrescripcion(e, hoy);
  if (e.causa === 'pagada_antes_del_corte') return erroresDelPagoDoble(e);
  return {};
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** El código del documento debe ser el identificador que usa el servidor, no un número cualquiera. */
export function errorDelDocumentoDelPago(valor: string): Record<string, string> {
  if (!valor.trim()) return { documentoDelPagoId: 'Indique el documento que pagó.' };
  if (!UUID.test(valor.trim()))
    return {
      documentoDelPagoId:
        'No es un código válido: son 36 caracteres con guiones, no el número del documento. Cópielo de la dirección de la página del documento (la ayuda del campo dice dónde).',
    };
  return {};
}

/** Los módulos activos que pueden haber registrado el pago, por nombre. */
export function opcionesDeModulosDePago(activo: (clave: string) => boolean): OpcionBuscable<string>[] {
  return Object.entries(MODULOS_DE_PAGO_EN_EFECTIVO)
    .filter(([clave]) => activo(clave))
    .map(([valor, texto]) => ({ valor, texto }))
    .sort((a, b) => a.texto.localeCompare(b.texto, 'es'));
}

function erroresDelPagoSustituto(e: EdicionDeDescarte): Record<string, string> {
  if (e.causa !== 'ya_pagada') return {};
  if (e.medio === 'cuenta_bancaria')
    return e.movimientoDePagoId ? {} : { movimientoDePagoId: 'Elija el pago hecho en Bancos.' };
  return {
    ...(e.moduloDelPago.trim() ? {} : { moduloDelPago: 'Indique el módulo que registró el pago.' }),
    ...errorDelDocumentoDelPago(e.documentoDelPagoId),
    ...(e.fecha ? {} : { fecha: 'Indique la fecha del pago.' }),
  };
}

export function erroresDeDescartar(e: EdicionDeDescarte, hoy: string): Record<string, string> {
  const errores: Record<string, string> = { ...erroresDeLaCausa(e, hoy), ...erroresDelPagoSustituto(e) };
  if (!e.causa) errores.causa = 'Elija por qué se descarta la deuda.';
  const motivo = errorDelMotivo(e.motivo);
  if (motivo) errores.motivo = motivo;
  return errores;
}

/** El cuerpo de la solicitud: cada causa manda solo lo suyo. */
export function pedidoDeDescartar(e: EdicionDeDescarte): PeticionDeDescarte {
  const base = { causa: e.causa as CausaDeDescarte, motivo: e.motivo.trim() };
  if (e.causa === 'prescrita') return { ...base, fecha: e.fecha };
  if (e.causa === 'pagada_antes_del_corte')
    return { ...base, proveedorId: e.proveedorId ?? undefined, naturaleza: e.naturaleza ?? undefined };
  if (e.causa !== 'ya_pagada') return base;
  if (e.medio === 'cuenta_bancaria')
    return { ...base, medio: e.medio, movimientoDePagoId: e.movimientoDePagoId ?? undefined };
  return {
    ...base,
    medio: e.medio,
    moduloDelPago: e.moduloDelPago.trim(),
    documentoDelPagoId: e.documentoDelPagoId.trim(),
    fecha: e.fecha,
  };
}

/** Lo que va a pasar si confirma, para decirlo antes de enviar. */
export function resumenDeReconocer(cheque: ChequeAnulado, proveedor: string): string {
  return `Se creará una cuenta por pagar de ${formatearMonto(cheque.monto)} a nombre de ${proveedor}, con fecha ${formatearFecha(cheque.fechaDelInverso)}.`;
}

export function resumenDeDescartar(e: EdicionDeDescarte): string {
  const monto = e.cheque ? formatearMonto(e.cheque.monto) : '';
  if (e.causa === 'ya_pagada')
    return `La deuda de ${monto} se da por pagada con el pago elegido; no se creará ninguna cuenta por pagar.`;
  if (e.causa === 'pagada_antes_del_corte')
    return `Se registra un saldo a favor de ${monto} con el proveedor elegido; no se creará ninguna cuenta por pagar.`;
  if (e.causa === 'prescrita')
    return `La deuda de ${monto} se da de baja como prescrita; no se creará ninguna cuenta por pagar.`;
  return `La deuda de ${monto} se da por inexistente; no se creará ninguna cuenta por pagar.`;
}
