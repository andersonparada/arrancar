import { textoDeEdicion, textoONulo } from '@/modulos/core/utilidades/edicion';
import type { DatosDePrecio, FormaDeLabor } from '../../servicios/labores.tipos';
import { lugarDelPrecio, tituloDeForma, type Formatos } from './detalles-de-labor';

/** El código con el que el servidor pide el motivo: es él quien sabe si el precio baja. */
export const FALTA_EL_MOTIVO = 'falta_motivo_de_la_rebaja';

export interface EdicionDePrecio {
  formaDeLaborId: string;
  /** «Corte · por caja», para el título y el resumen. */
  labor: string;
  unidad: string;
  localidadId: string | null;
  precio: string;
  vigenteDesde: string;
  motivo: string;
  acuerdoFirmadoEn: string;
}

export interface PrecioAPoner {
  labor: string;
  forma: Pick<FormaDeLabor, 'id' | 'forma' | 'unidad' | 'variante'>;
  localidadId: string | null;
  hoy: string;
  /** Desde cuándo se propone que rija (lo pendiente más viejo); sin él, hoy. */
  desde?: string;
}

const UNIDAD_DE_LA_FORMA = { dia: 'por día', hora: 'por hora', destajo: '' } as const;

export function edicionDePrecio({ labor, forma, localidadId, hoy, desde }: PrecioAPoner): EdicionDePrecio {
  return {
    formaDeLaborId: forma.id,
    labor: `${labor} · ${tituloDeForma(forma).toLowerCase()}`,
    unidad: forma.forma === 'destajo' ? `por ${forma.unidad ?? 'unidad'}` : UNIDAD_DE_LA_FORMA[forma.forma],
    localidadId,
    precio: '',
    vigenteDesde: desde ?? hoy,
    motivo: '',
    acuerdoFirmadoEn: '',
  };
}

/** Grupos de miles bien formados: «1,200», «1,200,000.50». Un cero delante no agrupa: «0,125» es un decimal. */
const CON_MILES = /^[1-9]\d{0,2}(,\d{3})+(\.\d*)?$/;

/** El precio escrito como lo entiende el servidor: la coma de miles sobra y cualquier otra es el decimal. */
export function precioEscrito(valor: string): string {
  const texto = textoDeEdicion(valor).trim();
  return CON_MILES.test(texto) ? texto.replaceAll(',', '') : texto.replace(',', '.');
}

/** El motivo y la fecha del acuerdo solo viajan cuando el servidor ya los pidió. */
export function datosDePrecio(edicion: EdicionDePrecio, conMotivo: boolean): DatosDePrecio {
  return {
    formaDeLaborId: edicion.formaDeLaborId,
    localidadId: edicion.localidadId,
    precio: precioEscrito(edicion.precio),
    vigenteDesde: edicion.vigenteDesde,
    motivo: conMotivo ? textoONulo(edicion.motivo) : null,
    acuerdoFirmadoEn: conMotivo ? textoONulo(edicion.acuerdoFirmadoEn) : null,
  };
}

/** Lo que va a pasar al guardar, en una línea; nulo mientras falte el precio o la fecha. */
export function resumenDelPrecio(
  edicion: EdicionDePrecio,
  localidadNombre: string | null,
  formatos: Formatos,
): string | null {
  const precio = precioEscrito(edicion.precio);
  if (!(Number(precio) > 0) || !edicion.vigenteDesde) return null;
  const lugar = lugarDelPrecio(edicion.localidadId, localidadNombre);
  return `${lugar}: ${formatos.precio(precio)} ${edicion.unidad} desde el ${formatos.fecha(edicion.vigenteDesde)}.`;
}

/** Las localidades activas para elegir, por nombre; la primera opción es el precio para todas. */
export function opcionesDeFinca(
  localidades: readonly { id: string; nombre: string; activo: boolean }[],
): { valor: string | null; texto: string }[] {
  const activas = localidades.filter((l) => l.activo).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  return [{ valor: null, texto: 'Todas las localidades' }, ...activas.map((l) => ({ valor: l.id, texto: l.nombre }))];
}
