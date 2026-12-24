import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { Cuadraturas, DocumentoConciliatorio } from '../../servicios/reportes.api';

/** Lo que dice el encabezado cuando algo del corte se asentó después: «Hay Q 112.00 de 1 documento asentado después». */
export function resumenDeLoConciliado({ conciliado }: Pick<Cuadraturas, 'conciliado'>): string {
  const { documentos, monto } = conciliado;
  if (documentos === 0) return '';
  const cuantos = documentos === 1 ? '1 documento asentado' : `${documentos} documentos asentados`;
  return `Hay ${formatearMonto(monto)} de ${cuantos} después.`;
}

const COMO: Record<DocumentoConciliatorio['tipo'], (d: DocumentoConciliatorio) => string> = {
  asentada_despues: (d) => `Del ${formatearFecha(d.fechaDelHecho)}, asentado el ${formatearFecha(d.fecha)}`,
  baja_asentada_despues: (d) => `Baja del ${formatearFecha(d.fechaDelHecho)}, asentada el ${formatearFecha(d.fecha)}`,
  anulada_despues: (d) => `Del ${formatearFecha(d.fechaDelHecho)}, anulado el ${formatearFecha(d.fechaDeAnulacion!)}`,
};

/** Las dos fechas de un documento conciliatorio, según por qué lo es. */
export const comoSeAsento = (documento: DocumentoConciliatorio): string => COMO[documento.tipo](documento);

/** Las cuentas que tienen algo que detallar. */
export const cuentasConDocumentos = ({ comparadas }: Pick<Cuadraturas, 'comparadas'>) =>
  comparadas.filter(({ documentos }) => documentos.length > 0);
