import { and, eq, inArray, isNotNull } from 'drizzle-orm';
import {
  contextoEnCurso,
  transaccionEnCurso,
} from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { ajustesDeSaldo } from './ajustes-de-saldo.tablas.js';
import { aplicacionesDeAbonos, aplicacionesDeCobros } from './aplicaciones.tablas.js';
import { documentosDeCartera } from './documentos-de-cartera.tablas.js';
import { sustitucionesAnuladas } from './sustituciones-anuladas.tablas.js';

const MOTIVO = 'Se anuló la factura que cubría el comprobante';

/** Desactiva las copias que siguen vigentes en la factura y reactiva la fila de la que salió cada una. */
async function devolverAplicaciones(
  tabla: typeof aplicacionesDeCobros | typeof aplicacionesDeAbonos,
  facturaId: string,
): Promise<void> {
  const tx = transaccionEnCurso();
  const copias = await tx
    .update(tabla)
    .set({ vigente: false, actualizadoEn: new Date() })
    .where(and(eq(tabla.cargoId, facturaId), eq(tabla.vigente, true), isNotNull(tabla.trasladadaDeId)))
    .returning({ original: tabla.trasladadaDeId });
  if (copias.length === 0) return;
  const originales = copias.map(({ original }) => original!);
  await tx.update(tabla).set({ vigente: true, actualizadoEn: new Date() }).where(inArray(tabla.id, originales));
}

async function devolverAjustes(facturaId: string): Promise<void> {
  const tx = transaccionEnCurso();
  const { usuarioId } = contextoEnCurso();
  const anulado = { estado: 'anulado' as const, anuladoEn: new Date(), anuladoPor: usuarioId };
  const copias = await tx
    .update(ajustesDeSaldo)
    .set({ ...anulado, motivoDeAnulacion: MOTIVO, actualizadoEn: new Date() })
    .where(
      and(
        eq(ajustesDeSaldo.documentoId, facturaId),
        eq(ajustesDeSaldo.estado, 'vigente'),
        isNotNull(ajustesDeSaldo.trasladadoDeId),
      ),
    )
    .returning({ original: ajustesDeSaldo.trasladadoDeId });
  if (copias.length === 0) return;
  await revivirAjustes(copias.map(({ original }) => original!));
}

async function revivirAjustes(ids: string[]): Promise<void> {
  await transaccionEnCurso()
    .update(ajustesDeSaldo)
    .set({ estado: 'vigente', anuladoEn: null, anuladoPor: null, motivoDeAnulacion: null, actualizadoEn: new Date() })
    .where(inArray(ajustesDeSaldo.id, ids));
}

/** Los comprobantes vuelven a estar vigentes y queda el tramo en que estuvieron sustituidos. */
export async function deshacerElTraslado({ facturaId, hasta }: { facturaId: string; hasta: string }): Promise<void> {
  const tx = transaccionEnCurso();
  await devolverAplicaciones(aplicacionesDeCobros, facturaId);
  await devolverAplicaciones(aplicacionesDeAbonos, facturaId);
  await devolverAjustes(facturaId);
  const comprobantes = await tx
    .select({ id: documentosDeCartera.id, desde: documentosDeCartera.sustituidoEl })
    .from(documentosDeCartera)
    .where(eq(documentosDeCartera.sustituidoPorId, facturaId));
  if (comprobantes.length === 0) return;
  const { empresaId } = contextoEnCurso();
  await tx.insert(sustitucionesAnuladas).values(
    comprobantes.map(({ id, desde }) => ({
      ...{ empresaId, documentoId: id, sustituidoPorId: facturaId },
      ...{ desde: desde!, hasta: desde! > hasta ? desde! : hasta },
    })),
  );
  await tx
    .update(documentosDeCartera)
    .set({ estado: 'vigente', sustituidoPorId: null, sustituidoEl: null, actualizadoEn: new Date() })
    .where(eq(documentosDeCartera.sustituidoPorId, facturaId));
}
