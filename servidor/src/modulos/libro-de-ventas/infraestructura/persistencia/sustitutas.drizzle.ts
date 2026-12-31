import { eq } from 'drizzle-orm';
import { deLaTransaccion } from '../../../core/base-datos/columnas.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { NumeracionSustituta } from '../../aplicacion/puertos/puertos-de-documentos.js';
import { documentos } from './documentos.tablas.js';

const cambioDeAutoria = () => ({ actualizadoEn: new Date(), actualizadoPor: deLaTransaccion.usuario() });

export async function sustitutaDe(documentoId: string): Promise<{ autorizacion: string; fecha: string } | null> {
  const [fila] = await transaccionEnCurso()
    .select({ autorizacion: documentos.sustitutaAutorizacionFel, fecha: documentos.sustitutaFecha })
    .from(documentos)
    .where(eq(documentos.id, documentoId));
  return fila?.autorizacion ? { autorizacion: fila.autorizacion, fecha: fila.fecha! } : null;
}

export async function anotarSustituta(
  documentoId: string,
  { serie, numero, autorizacionFel, fechaEmision }: NumeracionSustituta,
): Promise<void> {
  await transaccionEnCurso()
    .update(documentos)
    .set({
      ...{ sustitutaSerie: serie, sustitutaNumero: numero },
      ...{ sustitutaAutorizacionFel: autorizacionFel, sustitutaFecha: fechaEmision },
      ...cambioDeAutoria(),
    })
    .where(eq(documentos.id, documentoId));
}
