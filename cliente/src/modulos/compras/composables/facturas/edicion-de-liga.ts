import { aCentavos } from '@/modulos/core/utilidades/conversion-de-montos';
import type { LineaDeOrden } from '../../servicios/ordenes.api';
import type { DatosDeLiga, FacturaPorLigar, ParteDeLiga } from '../../servicios/facturas.api';

export interface RenglonDeLiga {
  lineaDeDocumentoId: string;
  /** Vacío: no es de esta orden. */
  lineaDeOrdenId: string;
  cantidad: string;
  /** Vacío: todo lo que queda de la línea de la factura. */
  total: string;
  repone: '' | 'si' | 'no';
}

export interface FormularioDeLiga {
  documentoId: string;
  renglones: RenglonDeLiga[];
  motivo: string;
}

export const esNotaDeCredito = (tipo: string): boolean => tipo === 'nota_de_credito';

/** El monto se escribe en la moneda de la factura: si no es en quetzales, se dice. */
export const etiquetaDelMonto = (moneda: string): string =>
  moneda === 'GTQ' ? 'Monto que le toca, con IVA' : `Monto que le toca, con IVA, en ${moneda}`;

/**
 * Lo que llegó y no se ha facturado, con lo recibido directo que aún no se liga; si no ha llegado nada, lo pedido que
 * falta facturar. Vacío si lo recibido directo no se puede saber (`null`).
 */
export function cantidadSugerida(
  { cantidad, recibida, facturada }: LineaDeOrden,
  directo: string | null = '0',
): string {
  if (directo === null) return '';
  const delRecibido = Number(recibida) + Number(directo) - Number(facturada);
  const delPedido = Number(cantidad) - Number(facturada);
  const sugerida = delRecibido > 0 ? delRecibido : delPedido;
  return sugerida > 0 ? String(Number(sugerida.toFixed(4))) : '';
}

/** El precio que sale de repartir el monto entre la cantidad, en la moneda del documento; nulo si falta alguno. */
export function precioQueResulta(monto: string, cantidad: string): number | null {
  const centavos = aCentavos(monto.trim());
  const unidades = Number(cantidad);
  return centavos !== null && unidades > 0 ? Math.round(centavos / unidades) / 100 : null;
}

/** Con una sola cosa de cada lado ya viene puesta; en una nota la cantidad se deja para que la diga. */
export function ligaNueva(documento: FacturaPorLigar | undefined, lineas: LineaDeOrden[]): FormularioDeLiga {
  if (!documento) return { documentoId: '', renglones: [], motivo: '' };
  const unica = lineas.length === 1 && documento.lineas.length === 1 ? lineas[0] : undefined;
  const directo = unica ? documento.lineas[0]!.recibidoDirecto[unica.id] : undefined;
  const cantidad = unica && !esNotaDeCredito(documento.tipo) ? cantidadSugerida(unica, directo) : '';
  return {
    documentoId: documento.documentoId,
    motivo: '',
    renglones: documento.lineas.map(({ lineaId }) => ({
      lineaDeDocumentoId: lineaId,
      lineaDeOrdenId: unica?.id ?? '',
      ...{ cantidad, total: '', repone: '' as const },
    })),
  };
}

const elegidos = ({ renglones }: FormularioDeLiga) => renglones.filter((r) => r.lineaDeOrdenId);

/** Lo que falta por decir, por campo. */
export function faltantesDeLiga(formulario: FormularioDeLiga, tipo: string): Record<string, string> {
  const marcados = elegidos(formulario);
  if (marcados.length === 0) return { partes: 'Diga a qué corresponde al menos una cosa de la factura.' };
  const faltan: Record<string, string> = {};
  for (const { lineaDeDocumentoId: id, cantidad, repone } of marcados) {
    if (!esNotaDeCredito(tipo) && !(Number(cantidad) > 0)) faltan[`cantidad.${id}`] = 'Escriba cuánto cobra.';
    if (esNotaDeCredito(tipo) && Number(cantidad) > 0 && !repone)
      faltan[`repone.${id}`] = 'Diga si se lo van a reponer.';
  }
  return faltan;
}

function parteDe(renglon: RenglonDeLiga, ordenId: string, tipo: string): ParteDeLiga {
  const { lineaDeDocumentoId, lineaDeOrdenId, cantidad, total, repone } = renglon;
  const conReposicion = esNotaDeCredito(tipo) && Number(cantidad) > 0;
  return {
    ...{ ordenId, lineaDeOrdenId, lineaDeDocumentoId },
    cantidad: cantidad.trim() || '0',
    total: total.trim() || null,
    repone: conReposicion ? repone === 'si' : null,
  };
}

export function datosDeLiga(
  formulario: FormularioDeLiga,
  { ordenId, tipo, claveDeIdempotencia }: { ordenId: string; tipo: string; claveDeIdempotencia: string },
): DatosDeLiga {
  return {
    claveDeIdempotencia,
    motivoDeLaDiferencia: formulario.motivo.trim() || null,
    partes: elegidos(formulario).map((renglon) => parteDe(renglon, ordenId, tipo)),
  };
}
