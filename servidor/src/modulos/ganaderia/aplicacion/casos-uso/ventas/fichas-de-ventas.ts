import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { situacionDelDocumento } from '../../../dominio/venta-sin-documento.js';
import type { FichaDeVentaDto, VentaDto } from '../../dto/venta.dto.js';
import type { VentaLeida } from '../../puertos/consultas-de-salidas.js';
import { bajaConSoporte } from '../bajas/fichas-de-bajas.js';
import { sinPreciosDeVenta } from '../../dto/precios.js';
import type { DependenciasDeVentas } from './dependencias-de-ventas.js';
import { conDocumentosLigados } from './documento-ligado.js';

/** La venta con lo que le falta de documento a hoy: si aparece en «sin documento», cuántos días lleva y si ya está en rojo. */
export function ventaConSituacion(leida: VentaLeida, hoy: string, diasParaLigar: number): VentaDto {
  const { estado, documentoDeVentaId, documentoAnulado, fecha } = leida;
  return {
    ...leida,
    ...situacionDelDocumento({ estado, documentoDeVentaId, documentoAnulado, fecha }, hoy, diasParaLigar),
  };
}

/** La ficha de una venta: sus datos, su documento, sus bajas con su soporte y sus documentos de respaldo. */
export async function fichaDeVenta(
  dependencias: DependenciasDeVentas,
  operador: Operador,
  ventaId: string,
): Promise<FichaDeVentaDto> {
  const { consultas, bajas, documentos, reloj, configuracion } = dependencias;
  const venta = ventaConSituacion(
    await consultas.obtener(ventaId),
    await reloj.hoy(operador),
    await configuracion.diasParaLigarDocumento(operador),
  );
  return {
    ...venta,
    bajas: (await bajas.deLaVenta(ventaId)).map(bajaConSoporte),
    documentos: await documentos.delDueno({ tipo: 'venta', id: ventaId }),
  };
}

/** La ficha para devolverla a quien la pidió: sin los precios si no tiene `ganaderia.ventas.ver` (§11.1). */
export async function fichaDeVentaParaElOperador(
  dependencias: DependenciasDeVentas,
  operador: Operador,
  ventaId: string,
): Promise<FichaDeVentaDto> {
  const completa = await fichaDeVenta(dependencias, operador, ventaId);
  const puedeVer = await dependencias.permisos.tiene(operador, 'ganaderia.ventas.ver');
  // Se compara lo que quien pide puede ver: sin los precios de la venta no se dice si el monto coincide.
  const visible = puedeVer ? completa : sinPreciosDeVenta(completa);
  const [conDocumento] = await conDocumentosLigados(dependencias, operador, [visible]);
  return conDocumento!;
}
