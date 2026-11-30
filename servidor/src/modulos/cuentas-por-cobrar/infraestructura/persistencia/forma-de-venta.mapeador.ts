import { Identificador } from '../../../core/compartido/dominio/identificador.js';
import type { FormaDeVentaDto, NumeracionDeFormaDto } from '../../aplicacion/dto/forma-de-venta.dto.js';
import { FormaDeVenta, type FormaEnCaja } from '../../dominio/forma-de-venta.js';
import type { formasDeVenta } from './formas-de-venta.tablas.js';

type Fila = typeof formasDeVenta.$inferSelect;

/** Lo que se lee aparte de la fila de la forma: sus cajas, sus usuarios y sus numeraciones. */
export interface DetalleDeForma {
  cajas: FormaEnCaja[];
  usuarios: string[];
  numeraciones: NumeracionDeFormaDto[];
}

/** El prefijo de la numeración general (sin caja) y activa; si no hay, `null`. */
const prefijoGeneral = (numeraciones: readonly NumeracionDeFormaDto[]) =>
  numeraciones.find((numeracion) => numeracion.cajaId === null && numeracion.activa)?.prefijo ?? null;

/** Traduce entre la fila de la tabla, la entidad y lo que ve la pantalla. */
export const mapeadorDeForma = {
  aEntidad(fila: Fila, { cajas, usuarios }: Pick<DetalleDeForma, 'cajas' | 'usuarios'>): FormaDeVenta {
    return FormaDeVenta.reconstruir({
      id: Identificador.desde(fila.id),
      empresaId: Identificador.desde(fila.empresaId),
      nombre: fila.nombre,
      activa: fila.activa,
      tituloDelComprobante: fila.tituloDelComprobante as FormaDeVentaDto['tituloDelComprobante'],
      plantilla: fila.plantilla as FormaDeVentaDto['plantilla'],
      admiteCredito: fila.admiteCredito,
      aplicaATodasLasCajas: fila.aplicaATodasLasCajas,
      aplicaATodosLosUsuarios: fila.aplicaATodosLosUsuarios,
      cajas,
      usuarios,
    });
  },

  aFila(forma: FormaDeVenta): typeof formasDeVenta.$inferInsert {
    const { id, empresaId, cajas, usuarios, ...datos } = forma.instantanea();
    return { ...datos, id: id.valor, empresaId: empresaId.valor };
  },

  aDto(fila: Fila, detalle: DetalleDeForma): FormaDeVentaDto {
    return {
      id: fila.id,
      nombre: fila.nombre,
      activa: fila.activa,
      clase: 'control',
      tituloDelComprobante: fila.tituloDelComprobante as FormaDeVentaDto['tituloDelComprobante'],
      plantilla: fila.plantilla as FormaDeVentaDto['plantilla'],
      admiteCredito: fila.admiteCredito,
      aplicaATodasLasCajas: fila.aplicaATodasLasCajas,
      aplicaATodosLosUsuarios: fila.aplicaATodosLosUsuarios,
      cajas: detalle.cajas,
      usuarios: detalle.usuarios,
      prefijo: prefijoGeneral(detalle.numeraciones),
      numeraciones: detalle.numeraciones,
    };
  },
};
