import type { OpcionBuscable } from '@/modulos/core/utilidades/busqueda-de-opciones';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { ClienteParaVentas, DocumentoEnLista } from '../../servicios/documentos.api';
import type { ConceptoDeIngreso } from '../../servicios/conceptos-de-ingreso.api';
import { sinResultados, type BusquedaDeFacturas } from '../documentos/busqueda-de-facturas';
import { FORMULARIO_DE_DOCUMENTO } from '../../textos-de-documentos';
import {
  CLASES_FISCALES,
  DESTINOS_DE_DOCUMENTO,
  NOMBRE_CORTO_DE_DOCUMENTO,
  TIPOS_DE_LINEA,
} from '../../textos-de-documentos';
import { admiteNota, CODIGOS_DTE_DE_LA_FAMILIA, tituloDeDocumento } from '../documentos/tipos-de-documento';

export const DEJAR_COMO_ESTA = 'Dejar como está';
type Opcion<T> = OpcionBuscable<T | null>;

const porTexto = <T>(a: OpcionBuscable<T>, b: OpcionBuscable<T>): number =>
  a.texto.localeCompare(b.texto, 'es', { sensitivity: 'base' });

/** Cada texto de un catálogo como opción, por nombre y con «Dejar como está» al principio. */
function conDejarComoEsta<T extends string>(opciones: OpcionBuscable<T>[]): Opcion<T>[] {
  return [{ valor: null, texto: DEJAR_COMO_ESTA }, ...opciones.sort(porTexto)];
}

const deTextos = <T extends string>(textos: Record<T, string>): OpcionBuscable<T>[] =>
  (Object.entries(textos) as [T, string][]).map(([valor, texto]) => ({ valor, texto }));

/** Los conceptos activos por nombre. */
export const opcionesDeConceptos = (conceptos: readonly ConceptoDeIngreso[]): Opcion<string>[] =>
  conDejarComoEsta(conceptos.filter(({ activo }) => activo).map(({ id, nombre }) => ({ valor: id, texto: nombre })));

/** Los clientes activos por nombre. */
export const opcionesDeClientes = (clientes: readonly ClienteParaVentas[]): Opcion<string>[] =>
  conDejarComoEsta(clientes.filter(({ activo }) => activo).map(({ id, nombre }) => ({ valor: id, texto: nombre })));

export const opcionesDeClase = () => conDejarComoEsta(deTextos(CLASES_FISCALES));
export const opcionesDeTipoDeLinea = () => conDejarComoEsta(deTextos(TIPOS_DE_LINEA));

/** Con cartera se puede elegir el destino; sin ella no hay nada que elegir. */
export const opcionesDeDestinos = () => conDejarComoEsta(deTextos(DESTINOS_DE_DOCUMENTO));

/** Cómo se muestran fecha y monto en la opción de una factura. */
export interface FormatoDeOpcion {
  fecha: (fecha: string) => string;
  monto: (monto: string) => string;
}

/** Las facturas vigentes que una nota puede corregir, la más reciente primero. */
export function opcionesDeFacturas(
  documentos: readonly DocumentoEnLista[],
  formato: FormatoDeOpcion,
): OpcionBuscable<string | null>[] {
  const facturas = documentos
    .filter(({ tipo, estado }) => estado === 'vigente' && admiteNota(tipo))
    .sort((a, b) => b.fechaEmision.localeCompare(a.fechaEmision))
    .map((documento) => ({
      valor: documento.id as string | null,
      texto: `${tituloDeDocumento(documento)} · ${formato.fecha(documento.fechaEmision)} · ${formato.monto(documento.total)}`,
    }));
  return [{ valor: null, texto: 'Elija la factura' }, ...facturas];
}

/** «Todos los tipos» y luego cada código de la SAT con el nombre de su familia, por nombre. */
export function opcionesDeTipoDeDte(): { valor: string; texto: string }[] {
  const codigos = Object.entries(CODIGOS_DTE_DE_LA_FAMILIA).flatMap(([familia, lista]) =>
    lista.map((codigo) => ({
      valor: codigo,
      texto: `${codigo} · ${NOMBRE_CORTO_DE_DOCUMENTO[familia as keyof typeof NOMBRE_CORTO_DE_DOCUMENTO]}`,
    })),
  );
  return [{ valor: '', texto: 'Todos los tipos' }, ...codigos.sort(porTexto)];
}

export const OPCIONES_DE_ESTADO_EN_LA_SAT = [
  { valor: '', texto: 'Todos' },
  { valor: 'vigente', texto: 'Vigentes' },
  { valor: 'anulado', texto: 'Anulados en la SAT' },
] as const;

/** Cómo se escriben fecha y monto en la opción de una factura. */
export const formatoDeOpcionDeFactura: FormatoDeOpcion = {
  fecha: formatearFecha,
  monto: (monto) => formatearMonto(monto),
};

/** Lo que se le dice al usuario bajo el selector de facturas: leyendo, falló la lectura, no hay o hay más. */
export function ayudaDeLasFacturas(
  { cargando, fallo, elementos, hayMas }: BusquedaDeFacturas,
  { clienteId, texto, buscable }: { clienteId: string | null; texto: string; buscable?: boolean },
): string {
  if (buscable === false) return 'Escoja primero el cliente.';
  if (cargando) return 'Buscando las facturas…';
  if (fallo) return 'No se pudieron leer las facturas. Revise su conexión y pulse «Reintentar».';
  if (elementos.length === 0) return sinResultados(clienteId, texto);
  return hayMas ? FORMULARIO_DE_DOCUMENTO.hayMasFacturas : '';
}
