import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { CausaDeAnulacion, DatosDeAnulacion, FichaDeDocumento } from '../../servicios/documentos.api';
import type { DestinoDelDinero } from '../../servicios/liquidaciones.tipos';
import { CAUSAS_DE_ANULACION } from '../../textos-de-documentos';
import { tituloDeDocumento } from './tipos-de-documento';

export const MAXIMO_DEL_MOTIVO = 300;

/**
 * Lo que se escribe en la ventana de anular; la causa vacía es «todavía no escogió». `fecha` solo se manda si la
 * SAT anuló el DTE; debe caer entre `desde` (la emisión) y `hasta` (hoy).
 */
export interface EdicionDeAnulacion {
  abierta: boolean;
  causa: CausaDeAnulacion | '';
  motivo: string;
  fecha: string;
  /** Solo si el documento se cobró de contado, y entonces es obligatorio; vacío es «todavía no escogió». */
  destinoDelDinero: DestinoDelDinero | '';
  desde: string;
  hasta: string;
}

export const edicionDeAnulacionVacia = (): EdicionDeAnulacion => ({
  abierta: false,
  causa: '',
  motivo: '',
  fecha: '',
  destinoDelDinero: '',
  desde: '',
  hasta: '',
});

/** La ventana abierta para esta factura: la fecha de la SAT empieza vacía (que la escriba a propósito) y no sale de [emisión, hoy]. */
export const edicionDeAnulacionAbierta = (emision: string, hoy: string): EdicionDeAnulacion => ({
  ...edicionDeAnulacionVacia(),
  abierta: true,
  fecha: '',
  desde: emision,
  hasta: hoy,
});

/** La fecha de la SAT solo se pide cuando la causa es que la SAT ya anuló el DTE. */
export const pideFechaDeLaSat = (causa: EdicionDeAnulacion['causa']): boolean => causa === 'fel_anulada_en_la_sat';

function errorDeFecha({ fecha, desde, hasta }: EdicionDeAnulacion): string | null {
  if (!fecha) return 'Escriba la fecha en que la SAT anuló el documento.';
  if (fecha < desde) return `No puede ser anterior a la emisión (${formatearFecha(desde)}).`;
  if (fecha > hasta) return 'No puede ser posterior a hoy.';
  return null;
}

/** Las causas por nombre, con la invitación a escoger primero. */
export function opcionesDeCausa(): { valor: CausaDeAnulacion | ''; texto: string }[] {
  const causas = (Object.entries(CAUSAS_DE_ANULACION) as [CausaDeAnulacion, string][])
    .map(([valor, texto]) => ({ valor, texto }))
    .sort((a, b) => a.texto.localeCompare(b.texto, 'es', { sensitivity: 'base' }));
  return [{ valor: '', texto: 'Escoja la causa' }, ...causas];
}

function errorDelMotivo(motivo: string): string | null {
  const largo = motivo.trim().length;
  if (largo === 0) return 'Cuente brevemente qué pasó; así queda claro para quien revise el libro.';
  return largo > MAXIMO_DEL_MOTIVO ? `Acórtelo a ${MAXIMO_DEL_MOTIVO} caracteres o menos.` : null;
}

/** Errores por campo antes de molestar al servidor; vacío si todo está bien. `conDinero`: se cobró de contado y hay que escoger el destino. */
export function erroresDeAnulacion(edicion: EdicionDeAnulacion, conDinero = false): Record<string, string> {
  const errores: Record<string, string> = {};
  if (!edicion.causa) errores.causa = 'Escoja por qué se anula el registro.';
  const errorMotivo = errorDelMotivo(edicion.motivo);
  if (errorMotivo) errores.motivo = errorMotivo;
  const errorFecha = pideFechaDeLaSat(edicion.causa) ? errorDeFecha(edicion) : null;
  if (errorFecha) errores.fechaDeAnulacion = errorFecha;
  if (conDinero && !edicion.destinoDelDinero) {
    errores.destinoDelDinero = 'Escoja si devuelve lo cobrado o lo deja a favor del cliente.';
  }
  return errores;
}

/** El cuerpo de la solicitud; solo se llama con la edición ya validada. */
export function datosDeAnulacion({ causa, motivo, fecha, destinoDelDinero }: EdicionDeAnulacion): DatosDeAnulacion {
  const base = { causa: causa as CausaDeAnulacion, motivo: motivo.trim() };
  const datos = destinoDelDinero ? { ...base, liquidacion: { destinoDelDinero } } : base;
  return pideFechaDeLaSat(causa) ? { ...datos, fechaDeAnulacion: fecha } : datos;
}

const descripcion = (ficha: FichaDeDocumento): string =>
  `${tituloDeDocumento(ficha)} de ${ficha.nombreReceptor} por ${formatearMonto(ficha.totales.total)}`;

/**
 * Qué le pasa a lo suyo en la cartera. Lo que tiene destino y liquidación entró desde «Por cobrar sin cartera»: ahí los
 * cobros se sueltan solos y quedan a favor.
 */
function efectoEnLaCartera(ficha: FichaDeDocumento): string {
  if (ficha.ligaVentas) return SE_SUELTAN_LAS_VENTAS;
  if (!ficha.destino) return '';
  if (ficha.tipo === 'nota_de_credito') return ' Su abono en la cartera también se anula.';
  if (ficha.liquidaciones.length === 0) {
    return ' Su cargo en la cartera también se anula. Si ya tiene cobros, primero quítelos o anúlelos.';
  }
  return (
    ' Su cargo en la cartera también se anula. Lo que ya se cobró queda a favor del cliente, para aplicarlo a otra ' +
    'factura o devolverlo. Si tiene retenciones descontadas, un castigo o una diferencia perdonada aparte, primero ' +
    'deshágalos. Si la venta sí se hizo, emita la factura que sustituye a esta.'
  );
}

const SE_SUELTAN_LAS_VENTAS =
  ' Las ventas que cubre vuelven a quedar sin factura: lo vendido, lo cobrado y lo que deban no cambian, y después puede ' +
  'ligarlas con la factura correcta. Si la factura ya tiene cobros propios, primero quítelos o anúlelos.';

/** Lo que va a pasar al anular, para que el usuario lo lea antes de confirmar. */
export function resumenDeAnulacion(ficha: FichaDeDocumento): string {
  const rastro = `Se anulará el registro de ${descripcion(ficha)}. Quedará como rastro en el libro y no se podrá deshacer.`;
  return `${rastro}${efectoEnLaCartera(ficha)}`;
}

/** La pregunta antes de eliminar; dice qué se pierde. */
export function mensajeDeEliminacion(ficha: FichaDeDocumento): string {
  return `¿Eliminar ${descripcion(ficha)}? Se borra por completo, con sus líneas, y no se puede deshacer. Úselo solo si fue un error de captura; si no, anule el registro.`;
}

const SE_ANULA_DESDE_LA_VENTA =
  'Esta factura nació de una venta: para anularla, abra la venta que la originó (desde «Por cobrar» o el reporte de ventas). Al anular la venta se anula también aquí.';
const NACIO_DE_UNA_VENTA = 'Esta factura nació de una venta: desde el libro no se anula ni se elimina.';

/**
 * Por qué no se ofrece anular o eliminar un documento vigente, con los datos que trae la ficha. Solo explica: la
 * decisión de poder o no poder la toma el servidor (`puedeAnular`, `puedeEliminar`).
 */
export function explicacionesDeAcciones(ficha: FichaDeDocumento, conVentas: boolean): string[] {
  if (ficha.estado !== 'vigente') return [];
  if (ficha.deUnaVenta) return [conVentas ? SE_ANULA_DESDE_LA_VENTA : NACIO_DE_UNA_VENTA];
  return explicacionesDelLibro(ficha);
}

/** Las de un documento registrado en el libro. */
function explicacionesDelLibro(ficha: FichaDeDocumento): string[] {
  const explicaciones: string[] = [];
  if (ficha.ligaVentas) {
    explicaciones.push(
      'Esta factura está unida a ventas ya anotadas. Si anula el registro, esas ventas quedan otra vez sin factura. ' +
        'Si se equivocó de ventas, elija «Error al registrarlo» y vuelva a registrarla.',
    );
  }
  const vigentes = ficha.notas.filter((nota) => nota.estado === 'vigente');
  if (!ficha.puedeAnular && vigentes.length > 0) {
    explicaciones.push('Para anular esta factura, primero anule las notas que la corrigen.');
  }
  if (!ficha.puedeEliminar && ficha.procesado) {
    explicaciones.push('No se puede eliminar: la cartera ya lo procesó. Si hace falta, anule el registro.');
  } else if (!ficha.puedeEliminar && ficha.notas.length > 0) {
    explicaciones.push('No se puede eliminar porque tiene notas, aunque estén anuladas.');
  }
  return explicaciones;
}
