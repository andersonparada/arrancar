import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import { opcionesDeBodegasDelKardex, puedePedirElKardex } from '../existencias/bodegas-del-kardex';

interface ArticuloParaElegir {
  id: string;
  codigo: string;
  nombre: string;
  activo: boolean;
}

/** Los artículos del selector del kardex: por nombre, con el código delante y los inactivos señalados (aún tienen historia). */
export function opcionesDeArticulosDelReporte(articulos: ArticuloParaElegir[]): OpcionDeRegistro[] {
  return articulos
    .map((articulo) => ({
      valor: articulo.id as string | null,
      texto: `${articulo.nombre} (${articulo.codigo})${articulo.activo ? '' : ' — inactivo'}`,
    }))
    .sort((a, b) => a.texto.localeCompare(b.texto, 'es'));
}

/** Los dos semestres, en su orden natural. */
export const OPCIONES_DE_SEMESTRE: OpcionDeRegistro[] = [
  { valor: '1', texto: 'Primer semestre (de enero a junio)' },
  { valor: '2', texto: 'Segundo semestre (de julio a diciembre)' },
];

/**
 * Las bodegas del filtro. El kardex de toda la empresa solo lo ve quien tiene alcance total: los demás deben elegir
 * una bodega suya; en los otros reportes «Todas» significa todas las que el usuario ve (el reporte lo avisa).
 */
export function opcionesDeBodegasDelReporte(
  bodegas: Array<{ id: string; nombre: string; activo: boolean }>,
  esKardex: boolean,
  veTodas: boolean,
): OpcionDeRegistro[] {
  const opciones = opcionesDeBodegasDelKardex(bodegas, esKardex ? veTodas : true);
  return esKardex ? opciones : opciones.map((o) => (o.valor === null ? { ...o, texto: 'Todas las bodegas' } : o));
}

/** El kardex de quien no ve todas las bodegas espera a que llegue su bodega; los demás reportes no esperan nada. */
export function puedeArmarseAlAbrir(clave: string | undefined, bodegaId: string | null, veTodas: boolean): boolean {
  return clave === 'kardex' ? puedePedirElKardex(bodegaId, veTodas) : true;
}
