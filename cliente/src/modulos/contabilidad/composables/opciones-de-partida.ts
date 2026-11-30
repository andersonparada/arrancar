import type { Cuenta } from '../servicios/cuentas.api';
import type { LineaDePartida } from '../servicios/partidas.api';
import { lineaEnBlanco, type LineaEnFormulario } from './edicion-de-partida';

export interface OpcionDeSelector {
  valor: string | null;
  texto: string;
}

const textoDeCuenta = (codigo: string, nombre: string): string => `${codigo} · ${nombre}`;

/**
 * Las cuentas que se ofrecen en una línea: solo de detalle y activas, en el orden de la nomenclatura (por código, que es
 * como se buscan). Las que ya usa un borrador se conservan aunque se hayan inactivado, para no dejar la línea sin cuenta.
 */
export function opcionesDeCuentas(cuentas: Cuenta[], enUso: LineaDePartida[] = []): OpcionDeSelector[] {
  const usadas = new Set(enUso.map((linea) => linea.cuentaId));
  const ofrecidas = cuentas.filter((cuenta) => cuenta.esDeDetalle && (cuenta.activo || usadas.has(cuenta.id)));
  return ofrecidas
    .map((cuenta) => ({ valor: cuenta.id, texto: textoDeCuenta(cuenta.codigo, cuenta.nombre) }))
    .sort((a, b) => a.texto.localeCompare(b.texto, 'es', { numeric: true }));
}

/** Los terceros por nombre, con «Sin tercero» al inicio. */
export function opcionesDeTerceros(terceros: { id: string; nombreMostrar: string }[]): OpcionDeSelector[] {
  const ordenados = [...terceros].sort((a, b) => a.nombreMostrar.localeCompare(b.nombreMostrar, 'es'));
  return [{ valor: null, texto: 'Sin tercero' }, ...ordenados.map((t) => ({ valor: t.id, texto: t.nombreMostrar }))];
}

/**
 * Los mensajes del servidor que son de las líneas, cada uno con el número de la fila en pantalla. El servidor cuenta
 * solo las líneas con datos (los renglones en blanco no se envían), así que su índice se traduce a la fila real.
 */
export function erroresDeLineas(errores: Record<string, string>, lineas: LineaEnFormulario[]): string[] {
  const filas = lineas.map((linea, indice) => ({ linea, fila: indice + 1 })).filter((f) => !lineaEnBlanco(f.linea));
  return Object.entries(errores)
    .filter(([campo]) => campo.startsWith('lineas'))
    .map(([campo, mensaje]) => {
      const indice = /^lineas\.(\d+)/.exec(campo)?.[1];
      const fila = indice === undefined ? undefined : filas[Number(indice)]?.fila;
      return fila === undefined ? mensaje : `Línea ${fila}: ${mensaje}`;
    });
}

/** Los dos catálogos de los que sale el centro de costo de una línea. */
export interface CatalogoDeCentros {
  localidades: { id: string; nombre: string; activo: boolean }[];
  departamentos: { id: string; nombre: string; activo: boolean }[];
}

/** Valor del selector de centro de costo: `l:<id>` para una localidad, `d:<id>` para un departamento. */
export function centroDeLinea(linea: Pick<LineaEnFormulario, 'localidadId' | 'departamentoId'>): string | null {
  if (linea.localidadId) return `l:${linea.localidadId}`;
  return linea.departamentoId ? `d:${linea.departamentoId}` : null;
}

/** Pasa lo elegido en el selector a la línea: una línea lleva localidad o departamento, nunca los dos. */
export function conCentro(linea: LineaEnFormulario, valor: string | null): LineaEnFormulario {
  const id = valor?.slice(2) ?? null;
  return {
    ...linea,
    localidadId: valor?.startsWith('l:') ? id : null,
    departamentoId: valor?.startsWith('d:') ? id : null,
  };
}

/**
 * Localidades y departamentos por nombre. Los inactivos solo se ofrecen si la línea ya los usa (`enUso`), para no
 * dejarla sin centro al editar un borrador.
 */
export function opcionesDeCentros(catalogo: CatalogoDeCentros, enUso: (string | null)[] = []): OpcionDeSelector[] {
  const sirve = (prefijo: string, item: { id: string; activo: boolean }): boolean =>
    item.activo || enUso.includes(`${prefijo}:${item.id}`);
  const de = (prefijo: string, rotulo: string, items: { id: string; nombre: string; activo: boolean }[]) =>
    items
      .filter((item) => sirve(prefijo, item))
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
      .map((item) => ({ valor: `${prefijo}:${item.id}`, texto: `${rotulo}: ${item.nombre}` }));
  return [
    { valor: null, texto: 'Sin centro de costo' },
    ...de('l', 'Localidad', catalogo.localidades),
    ...de('d', 'Departamento', catalogo.departamentos),
  ];
}
