import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type {
  CausaDeAnulacion,
  DatosDeAnulacion,
  FichaDeDocumento,
  TipoDeDocumento,
} from '../../servicios/documentos.api';
import {
  CAUSAS_DE_ANULACION,
  textoDeCausa,
  NO_SE_ELIMINA_PORQUE_TUVO_PAGO,
  YA_TUVO_UN_PAGO,
} from '../../textos-de-documentos';
import { AVISO_AL_ANULAR_LA_FACTURA, AVISO_AL_ANULAR_LA_FACTURA_DE_VARIOS } from '../../textos-de-respaldo';
import { tituloDeDocumento } from './detalles-de-documento';
import {
  edicionDelDineroVacia,
  pendientesDelDinero,
  respuestaDelDinero,
  type EdicionDelDinero,
} from '../pagos/edicion-de-pago';
import { nombreDeLasNotas } from './notas-de-la-factura';

export const MAXIMO_DEL_MOTIVO = 300;

/** Lo que le pasa a sus recibos al anular la factura que los respalda. */
const avisoDeSusRecibos = (recibos: number): string => {
  if (recibos === 0) return '';
  return ` ${recibos === 1 ? AVISO_AL_ANULAR_LA_FACTURA : AVISO_AL_ANULAR_LA_FACTURA_DE_VARIOS}`;
};

/** Lo que se escribe en la ventana de anular; la causa vacía es «todavía no escogió». */
export interface EdicionDeAnulacion {
  abierta: boolean;
  causa: CausaDeAnulacion | '';
  motivo: string;
  /** La factura tiene pagos anotados: hay que decir qué pasó con ese dinero. */
  pideDinero: boolean;
  dinero: EdicionDelDinero;
}

export const edicionDeAnulacionVacia = (): EdicionDeAnulacion => ({
  abierta: false,
  causa: '',
  motivo: '',
  pideDinero: false,
  dinero: edicionDelDineroVacia(),
});

/** Las causas por nombre, con la invitación a escoger primero; en una factura especial el emisor es la empresa. */
export function opcionesDeCausa(tipo?: TipoDeDocumento): { valor: CausaDeAnulacion | ''; texto: string }[] {
  const causas = (Object.keys(CAUSAS_DE_ANULACION) as CausaDeAnulacion[])
    .map((valor) => ({ valor, texto: textoDeCausa(valor, tipo ?? 'factura') }))
    .sort((a, b) => a.texto.localeCompare(b.texto, 'es', { sensitivity: 'base' }));
  return [{ valor: '', texto: 'Escoja la causa' }, ...causas];
}

/** Errores por campo antes de molestar al servidor; vacío si todo está bien. */
export function erroresDeAnulacion(edicion: EdicionDeAnulacion, conBancos = false): Record<string, string> {
  const { causa, motivo } = edicion;
  const errores: Record<string, string> = {};
  const delDinero = edicion.pideDinero ? pendientesDelDinero(edicion.dinero, conBancos) : [];
  if (delDinero.length) errores.dinero = `Falta: ${delDinero.join(', ')}.`;
  if (!causa) errores.causa = 'Escoja por qué se anula el registro.';
  const largo = motivo.trim().length;
  if (largo === 0) errores.motivo = 'Cuente brevemente qué pasó; así queda claro para quien revise el libro.';
  else if (largo > MAXIMO_DEL_MOTIVO) errores.motivo = `Acórtelo a ${MAXIMO_DEL_MOTIVO} caracteres o menos.`;
  return errores;
}

/** El cuerpo de la solicitud; solo se llama con la edición ya validada. */
export function datosDeAnulacion(edicion: EdicionDeAnulacion): DatosDeAnulacion {
  const { causa, motivo, pideDinero } = edicion;
  const dinero = pideDinero ? respuestaDelDinero(edicion.dinero) : null;
  return { causa: causa as CausaDeAnulacion, motivo: motivo.trim(), ...(dinero ? { dinero } : {}) };
}

/** Lo que va a pasar al anular, para que el usuario lo lea antes de confirmar. */
export function resumenDeAnulacion(ficha: FichaDeDocumento): string {
  const documento = `${tituloDeDocumento(ficha)} de ${ficha.nombreEmisor} por ${formatearMonto(ficha.totales.total)}`;
  const retenido = ficha.retenciones.length > 0 ? ' Sus retenciones quedan guardadas en el registro anulado.' : '';
  const delRecibo = avisoDeSusRecibos(ficha.recibosRespaldados?.length ?? 0);
  const rastro = 'Quedará como rastro en el libro y no se podrá deshacer.';
  const yaPagada = ficha.tuvoPagos ? ` ${YA_TUVO_UN_PAGO}` : '';
  return `Se anulará el registro de ${documento}. ${rastro}${retenido}${delRecibo}${yaPagada}`;
}

/** El primer motivo que explica por qué no se puede eliminar (o anular, si es un recibo con factura). */
function porQueNoSeElimina(ficha: FichaDeDocumento): string | null {
  if (ficha.facturaDelRecibo)
    return `Para anular este recibo, primero anule su factura ${ficha.facturaDelRecibo.etiqueta}.`;
  if (ficha.recibosRespaldados?.length) return 'Esta factura no se elimina: si está mal anotada, anule el registro.';
  if (ficha.puedeEliminar) return null;
  if (ficha.tuvoPagos) return NO_SE_ELIMINA_PORQUE_TUVO_PAGO;
  if (ficha.procesadoEnDestinoEn) {
    const cuando = formatearFecha(ficha.procesadoEnDestinoEn);
    return `No se puede eliminar: el destino ya la procesó el ${cuando}. Si hace falta, anule el registro.`;
  }
  if (ficha.notas.length === 0) return null;
  return `No se puede eliminar porque tiene ${nombreDeLasNotas(ficha.notas)}, aunque estén anuladas.`;
}

/**
 * Por qué no se ofrece anular o eliminar un documento vigente, con los datos que trae la ficha. Solo explica: la
 * decisión de poder o no poder la toma el servidor (`puedeAnular`, `puedeEliminar`).
 */
export function explicacionesDeAcciones(ficha: FichaDeDocumento): string[] {
  if (ficha.estado !== 'vigente') return [];
  const explicaciones: string[] = [];
  const vigentes = ficha.notas.filter((nota) => nota.estado === 'vigente');
  if (!ficha.puedeAnular && vigentes.length > 0) {
    explicaciones.push(`Para anular esta factura, primero anule sus ${nombreDeLasNotas(vigentes)} vigentes.`);
  }
  const deEliminar = porQueNoSeElimina(ficha);
  if (deEliminar) explicaciones.push(deEliminar);
  return explicaciones;
}

/** «nota» para las notas de crédito y de débito; «factura» para el resto (el título y el aviso de eliminar lo usan). */
export const nombreDelRegistro = (ficha: Pick<FichaDeDocumento, 'tipo'>): 'nota' | 'factura' =>
  ficha.tipo === 'nota_de_credito' || ficha.tipo === 'nota_de_debito' ? 'nota' : 'factura';

/** La pregunta antes de eliminar; dice qué se pierde. */
export function mensajeDeEliminacion(ficha: FichaDeDocumento): string {
  const documento = `${tituloDeDocumento(ficha)} de ${ficha.nombreEmisor} por ${formatearMonto(ficha.totales.total)}`;
  return `¿Eliminar ${documento}? Se borra por completo, con sus líneas y retenciones, y no se puede deshacer. Úselo solo si fue un error de captura; si no, anule el registro.`;
}
