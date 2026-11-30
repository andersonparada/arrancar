import type { TipoDeLinea } from '../../servicios/documentos.api';
import type { DteEmitido } from '../../servicios/dte-emitidos.api';
import { CLASES_FISCALES, DESTINOS_DE_DOCUMENTO, TIPOS_DE_LINEA } from '../../textos-de-documentos';
import { MOTIVOS_DE_BLOQUEO } from '../../textos-de-la-bandeja';
import { faltantesDeLaFila, tieneClienteNuevo, valoresDeLaFila } from './datos-de-la-bandeja';

export interface InsigniaDeLaFila {
  texto: string;
  tono: 'campo' | 'trigo' | 'tierra' | 'rojo';
}

/** Las etiquetas que avisan lo importante de la fila a primera vista. */
export function insigniasDeLaFila(fila: DteEmitido): InsigniaDeLaFila[] {
  const insignias: InsigniaDeLaFila[] = [];
  if (fila.estadoSat === 'anulado') insignias.push({ texto: 'Anulado en la SAT', tono: 'rojo' });
  if (tieneClienteNuevo(fila)) insignias.push({ texto: 'Cliente nuevo', tono: 'trigo' });
  if (fila.estado === 'bloqueado') insignias.push({ texto: 'Bloqueado', tono: 'tierra' });
  if (fila.estado === 'registrado') insignias.push({ texto: 'Registrado', tono: 'campo' });
  return insignias;
}

export interface DatoDeLaFila {
  etiqueta: string;
  valor: string;
}

export const SIN_ELEGIR = 'Sin elegir';

/** Los nombres con los que se muestran los ids de la fila. */
export interface NombresDeLaFila {
  conceptos: ReadonlyMap<string, string>;
  clientes: ReadonlyMap<string, string>;
  /** El tipo (bien o servicio) de cada concepto, para el tipo de una fila con concepto escogido. */
  tiposDeConcepto?: ReadonlyMap<string, TipoDeLinea>;
}

/** El texto de una clave, o «Sin elegir» si no hay clave o no se conoce. */
const textoDe = (textos: ReadonlyMap<string, string> | Record<string, string>, clave: string | null): string =>
  (clave && (textos instanceof Map ? textos.get(clave) : (textos as Record<string, string>)[clave])) || SIN_ELEGIR;

/** Lo que valdría para la fila hoy: lo completado o, si falta, lo propuesto. */
export function datosDeLaFilaPendiente(fila: DteEmitido, nombres: NombresDeLaFila): DatoDeLaFila[] {
  const valores = valoresDeLaFila(fila, nombres.tiposDeConcepto);
  const cliente = textoDe(nombres.clientes, valores.clienteId);
  return [
    { etiqueta: 'Cliente', valor: cliente === SIN_ELEGIR && tieneClienteNuevo(fila) ? 'Se creará' : cliente },
    { etiqueta: 'Concepto', valor: textoDe(nombres.conceptos, valores.conceptoDeIngresoId) },
    { etiqueta: 'Clase', valor: textoDe(CLASES_FISCALES, valores.claseFiscal) },
    { etiqueta: 'Es', valor: textoDe(TIPOS_DE_LINEA, valores.tipoDeLinea) },
    ...(valores.destino ? [{ etiqueta: 'Cartera', valor: DESTINOS_DE_DOCUMENTO[valores.destino] }] : []),
  ];
}

/** Lo que falta para registrar, como una frase; vacío si no falta nada. */
export function textoDeLoQueFalta(fila: DteEmitido): string {
  const faltan = faltantesDeLaFila(fila);
  return faltan.length ? `Falta ${faltan.join(', ')}.` : '';
}

/** El aviso que acompaña a una fila que no está pendiente (por qué está bloqueada o descartada). */
export function notaDeLaFila(fila: DteEmitido): string {
  if (fila.estado === 'bloqueado') return fila.motivoDeBloqueo ? MOTIVOS_DE_BLOQUEO[fila.motivoDeBloqueo] : '';
  return fila.estado === 'descartado' && fila.motivoDeDescarte ? `Motivo: ${fila.motivoDeDescarte}` : '';
}
