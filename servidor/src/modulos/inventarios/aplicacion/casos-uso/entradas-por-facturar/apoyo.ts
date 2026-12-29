import { createHash } from 'node:crypto';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { EntradaYaGuardadaConOtrosDatos } from './errores.js';
import type { VistaDelKardex } from '../../dto/documento.dto.js';
import type { EntradaPorFacturarDto } from '../../dto/entrada-por-facturar.dto.js';
import { documentoSegunLaVista } from '../../kardex/vista-del-kardex.js';
import type { DocumentoGuardado } from '../../puertos/repositorio-de-documentos.js';
import type { DependenciasDeEntradasPorFacturar } from './dependencias.js';

/** Sin costos solo quedan cantidades; con precio pendiente tampoco hay total que mostrar. */
export function entradaSegunLaVista(entrada: EntradaPorFacturarDto, vista: VistaDelKardex): EntradaPorFacturarDto {
  const conTotal = entrada.sinPrecio.length > 0 ? { ...entrada, costoTotal: null, ivaEstimado: null } : entrada;
  if (vista.verCostos) return conTotal;
  return {
    ...conTotal,
    ...documentoSegunLaVista(conTotal, vista),
    ivaEstimado: null,
    sinPrecio: entrada.sinPrecio.map((renglon) => ({ ...renglon, montoEscrito: null })),
    ligas: entrada.ligas.map((liga) => ({ ...liga, costoFacturado: null })),
    bajas: entrada.bajas.map((baja) => ({ ...baja, monto: null })),
  };
}

/** La huella de la solicitud sin su clave: con ella se sabe si un reintento es el mismo. */
export function huellaDe({ claveDeIdempotencia: _clave, ...contenido }: { claveDeIdempotencia: string }): string {
  return createHash('sha256').update(JSON.stringify(contenido)).digest('hex');
}

/**
 * Con mala señal la pantalla reintenta: devuelve el documento que ya se guardó con esa clave, o `null`.
 * @throws EntradaYaGuardadaConOtrosDatos si la clave se usó con otro contenido.
 */
export async function yaGuardado(
  { entradas }: DependenciasDeEntradasPorFacturar,
  clave: string,
  huella: string,
): Promise<string | null> {
  const previo = await entradas.reservarClave(clave);
  if (!previo) return null;
  if (previo.hashDelContenido !== huella) throw new EntradaYaGuardadaConOtrosDatos();
  return previo.documentoId;
}

/** Toma la fila de la entrada y la relee: lo que se decide después ya no cambia bajo los pies. */
export async function tomarEntrada(
  { entradas, documentos }: DependenciasDeEntradasPorFacturar,
  documentoId: string,
): Promise<DocumentoGuardado> {
  await entradas.bloquear(documentoId);
  const documento = await documentos.buscar(documentoId);
  if (!documento || documento.clase !== 'entrada_por_facturar') throw new RecursoNoEncontrado('La entrada');
  return documento;
}
