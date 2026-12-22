import { textoDeEdicion, textoONulo } from '@/modulos/core/utilidades/edicion';
import type {
  ClaseDeDescuento,
  Descuento,
  DatosDeDescuento,
  SubtipoDeDeuda,
  TipoDeConstancia,
} from '../../servicios/descuentos.tipos';

/** Subtipo y constancia de un descuento, como se escriben en la ventana. */
export interface EdicionDeConstancia {
  subtipoDeDeuda: SubtipoDeDeuda | null;
  constanciaTipo: TipoDeConstancia | null;
  constanciaNumero: string;
  constanciaFecha: string;
}

export const NOMBRES_DE_SUBTIPO: Record<SubtipoDeDeuda, string> = {
  prestamo: 'Préstamo en dinero',
  tienda_o_comisariato: 'Compras en la tienda o comisariato',
  danos: 'Daños o faltantes',
};

export const NOMBRES_DE_CONSTANCIA: Record<TipoDeConstancia, string> = {
  documento_firmado: 'Documento firmado (pagaré, contrato o vale)',
  documento_de_venta: 'Documento de venta',
  aceptacion_escrita: 'Aceptación escrita de la persona',
  sentencia: 'Sentencia de un juez',
};

/**
 * A qué puede cambiar la deuda al corregirla: desde o hacia daños no se cambia; entre préstamo y tienda sí. `original` es
 * `null` en una deuda nueva.
 */
export function subtiposPosibles(original: SubtipoDeDeuda | null): SubtipoDeDeuda[] {
  const todos = Object.keys(NOMBRES_DE_SUBTIPO) as SubtipoDeDeuda[];
  if (original === null) return todos;
  return todos.filter((subtipo) => (subtipo === 'danos') === (original === 'danos'));
}

/** Qué explica cada subtipo al elegirlo: qué documento hace falta y por qué. */
export const AYUDA_DE_SUBTIPO: Record<SubtipoDeDeuda, string> = {
  prestamo:
    'Un préstamo en dinero. Hace falta el documento firmado por la persona (pagaré, contrato o vale). El monto total es lo que prestó: no se cobran intereses por descontarlo del salario. Planilla no asienta la salida de ese dinero: regístrela en Bancos o en caja contra la cuenta de préstamos y deudas de empleados.',
  tienda_o_comisariato:
    'Escriba el número del documento de venta: el DTE FEL si la tienda factura, o el número interno del vale si no. Guarde el vale o el documento firmado por el trabajador, que reconozca la compra y el monto. La compra en la tienda de la empresa debe ser voluntaria. El descuento toma solo la parte del salario que la ley permite embargar.',
  danos:
    'Un daño o faltante solo se descuenta con la aceptación escrita de la persona o con una sentencia (Código de Trabajo, art. 61). Sin una de las dos, no se puede registrar. Se descuenta en cinco planillas o más, según el mínimo de su empresa. Solo se descuenta en menos si la persona lo pidió por escrito; aceptar el daño no es pedirlo.',
};

const TIPOS_POR_SUBTIPO: Record<SubtipoDeDeuda, TipoDeConstancia[]> = {
  prestamo: ['documento_firmado'],
  tienda_o_comisariato: ['documento_de_venta'],
  danos: ['aceptacion_escrita', 'sentencia'],
};

/** Los documentos que sirven de constancia para el subtipo; sin subtipo, ninguno. */
export const tiposDeConstanciaDe = (subtipo: SubtipoDeDeuda | null): TipoDeConstancia[] =>
  subtipo ? TIPOS_POR_SUBTIPO[subtipo] : [];

/** Al cambiar el subtipo, el tipo de constancia pasa a uno que sirva (el primero) o a ninguno. */
export function conTipoParaElSubtipo<T extends EdicionDeConstancia>(edicion: T): T {
  const validos = tiposDeConstanciaDe(edicion.subtipoDeDeuda);
  if (edicion.constanciaTipo !== null && validos.includes(edicion.constanciaTipo)) return edicion;
  return { ...edicion, constanciaTipo: validos[0] ?? null };
}

/** Etiqueta del número según el documento. */
export function etiquetaDelNumero(tipo: TipoDeConstancia | null): string {
  if (tipo === 'sentencia') return 'Número de expediente de la sentencia';
  if (tipo === 'documento_de_venta') return 'Número del documento de venta (DTE FEL o interno)';
  return 'Número del documento';
}

/** Se muestra al registrar otro igual de una deuda anulada: corregir un error de captura puede usar el mismo documento. */
export const AYUDA_DE_DOCUMENTO_DE_ANULADO =
  'Si corrige un registro anulado, puede usar el mismo documento; si es una deuda nueva, necesita su propio documento.';

export const constanciaVacia = (): EdicionDeConstancia => ({
  subtipoDeDeuda: null,
  constanciaTipo: null,
  constanciaNumero: '',
  constanciaFecha: '',
});

export const constanciaDe = (descuento: Descuento): EdicionDeConstancia => ({
  subtipoDeDeuda: descuento.subtipoDeDeuda,
  constanciaTipo: descuento.constanciaTipo,
  constanciaNumero: textoDeEdicion(descuento.constanciaNumero),
  constanciaFecha: textoDeEdicion(descuento.constanciaFecha),
});

type DatosDeConstancia = Pick<
  DatosDeDescuento,
  'subtipoDeDeuda' | 'constanciaTipo' | 'constanciaNumero' | 'constanciaFecha'
>;

/**
 * Lo que se manda: la deuda con el patrono lleva subtipo y constancia; el anticipo conserva solo la que el descuento que se
 * corrige ya tenía (la del aumento de deuda), nunca la que quedó escrita antes de cambiar de clase; las demás clases, nada.
 */
export function datosDeConstancia(
  clase: ClaseDeDescuento | null,
  edicion: EdicionDeConstancia & { id?: string | null },
): DatosDeConstancia {
  const conservada = clase === 'anticipo' && !!edicion.id && edicion.constanciaTipo === 'documento_firmado';
  const llevaConstancia = clase === 'deuda_con_el_patrono' || conservada;
  return {
    subtipoDeDeuda: clase === 'deuda_con_el_patrono' ? edicion.subtipoDeDeuda : null,
    constanciaTipo: llevaConstancia ? edicion.constanciaTipo : null,
    constanciaNumero: llevaConstancia ? textoONulo(edicion.constanciaNumero) : null,
    constanciaFecha: llevaConstancia ? textoONulo(edicion.constanciaFecha) : null,
  };
}

const SIN_NUMERO = {
  sentencia: 'Escriba el número de expediente de la sentencia.',
  documento_de_venta: 'Escriba el número del documento de venta (DTE FEL o interno).',
} as const;

/** El número: obligatorio en la venta y la sentencia, de hasta 60 letras; si no hay número, debe haber fecha. */
function errorDelNumero(edicion: EdicionDeConstancia): string | null {
  const numero = edicion.constanciaNumero.trim();
  if (numero.length > 60) return 'El número lleva hasta 60 letras.';
  if (numero) return null;
  const tipo = edicion.constanciaTipo;
  if (tipo === 'sentencia' || tipo === 'documento_de_venta') return SIN_NUMERO[tipo];
  return edicion.constanciaFecha ? null : 'Escriba el número del documento o su fecha.';
}

/** Errores por campo de la constancia de una deuda con el patrono; el servidor revisa lo de fondo. */
export function erroresDeConstancia(
  clase: ClaseDeDescuento | null,
  edicion: EdicionDeConstancia,
): Record<string, string> {
  if (clase !== 'deuda_con_el_patrono') return {};
  if (!edicion.subtipoDeDeuda) {
    return { subtipoDeDeuda: 'Elija de qué es la deuda: préstamo, tienda o comisariato, o daños.' };
  }
  const errores: Record<string, string> = {};
  if (!edicion.constanciaTipo) errores.constanciaTipo = 'Elija el documento que respalda la deuda.';
  const numero = errorDelNumero(edicion);
  if (numero) errores.constanciaNumero = numero;
  return errores;
}
