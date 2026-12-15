import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { soporteDeBaja } from '../../../dominio/soporte-de-baja.js';
import type { BajaDto, BajaLeida, FichaDeBajaDto } from '../../dto/baja.dto.js';
import { sinPreciosDeVenta } from '../../dto/precios.js';
import type { VentaResumidaDto } from '../../dto/venta.dto.js';
import type { DependenciasDeBajas } from './dependencias-de-bajas.js';

/** La baja con su soporte, calculado por el dominio con las clases de documento que tiene. */
export function bajaConSoporte({ clasesDeDocumento, ...baja }: BajaLeida): BajaDto {
  return { ...baja, soporte: soporteDeBaja(baja, clasesDeDocumento) };
}

/** Lo que pide soporte y no lo tiene suficiente: vigente, de un tipo que lo necesita, sin papel o con uno débil. */
export function bajaSinSoporte(baja: BajaDto): boolean {
  return baja.estado === 'vigente' && (baja.soporte === 'sin_soporte' || baja.soporte === 'debil');
}

/** La venta de la baja; quien no tiene `ganaderia.ventas.ver` la ve sin precios (los quita el servidor). */
async function ventaDeLaBaja(
  { ventas, permisos }: Pick<DependenciasDeBajas, 'ventas' | 'permisos'>,
  datos: { operador: Operador; ventaId: string | null },
): Promise<VentaResumidaDto | null> {
  if (datos.ventaId === null) return null;
  const { id, numero, anioDeNumero, fecha, cliente, cabezas, precioPorKg, precioTotal, moneda } = await ventas.obtener(
    datos.ventaId,
  );
  const completa = { id, numero, anioDeNumero, fecha, cliente, cabezas, precioPorKg, precioTotal, moneda };
  return (await permisos.tiene(datos.operador, 'ganaderia.ventas.ver')) ? completa : sinPreciosDeVenta(completa);
}

/** La ficha de una baja: sus datos, su soporte, su venta y sus documentos de respaldo. */
export async function fichaDeBaja(
  dependencias: Pick<DependenciasDeBajas, 'consultas' | 'documentos' | 'ventas' | 'permisos'>,
  operador: Operador,
  bajaId: string,
): Promise<FichaDeBajaDto> {
  const baja = bajaConSoporte(await dependencias.consultas.obtener(bajaId));
  const documentos = await dependencias.documentos.delDueno({ tipo: 'baja', id: bajaId });
  const venta = await ventaDeLaBaja(dependencias, { operador, ventaId: baja.ventaId });
  return { ...baja, documentos, venta };
}
