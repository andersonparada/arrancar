import { and, eq, isNull, sql } from 'drizzle-orm';
import { CertificacionFelInmutable } from '../../../core/compartido/aplicacion/errores.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  AnulacionEnLaSat,
  CertificacionesDeVentas,
  CertificacionGuardada,
  CertificacionTranscrita,
} from '../../aplicacion/puertos/puertos-de-certificaciones.js';
import type {
  CertificacionDelCertificador,
  CertificacionesDelCertificador,
} from '../../aplicacion/puertos/puertos-de-venta-certificada.js';
import { certificacionesFel } from './certificaciones-fel.tablas.js';

const COLUMNAS = {
  id: certificacionesFel.id,
  autorizacion: certificacionesFel.autorizacion,
  tipoDte: certificacionesFel.tipoDte,
  serie: certificacionesFel.serie,
  numero: certificacionesFel.numero,
  fechaDeEmision: certificacionesFel.fechaDeEmision,
  documentoDeLibroId: certificacionesFel.documentoDeLibroId,
  nitDelEmisor: certificacionesFel.nitDelEmisor,
  verificacion: certificacionesFel.verificacion,
  estadoSat: certificacionesFel.estadoSat,
};

/** La certificación que todavía cuenta: la descartada no se vuelve a tocar. */
const vigente = (id: string) => and(eq(certificacionesFel.id, id), isNull(certificacionesFel.descartadaEn));

/** La RLS puede dar cero filas sin error: se exige que cambie exactamente una. */
function exigirUna(filas: readonly unknown[]): void {
  if (filas.length !== 1) throw new CertificacionFelInmutable();
}

export class CertificacionesDeVentasDrizzle implements CertificacionesDeVentas, CertificacionesDelCertificador {
  async registrarDelCertificador(certificacion: CertificacionDelCertificador): Promise<string> {
    const [fila] = await transaccionEnCurso()
      .insert(certificacionesFel)
      .values({ origen: 'venta_formal', medio: 'certificador', ...certificacion })
      .returning({ id: certificacionesFel.id });
    return fila!.id;
  }

  async registrar(certificacion: CertificacionTranscrita): Promise<string> {
    const [fila] = await transaccionEnCurso()
      .insert(certificacionesFel)
      .values({ origen: 'venta_formal', ...certificacion, medio: 'transcripcion', verificacion: 'sin_verificar' })
      .returning({ id: certificacionesFel.id });
    return fila!.id;
  }

  async buscar(certificacionId: string): Promise<CertificacionGuardada | null> {
    const [fila] = await transaccionEnCurso()
      .select(COLUMNAS)
      .from(certificacionesFel)
      .where(eq(certificacionesFel.id, certificacionId));
    return fila ?? null;
  }

  async anotarAnulacionEnLaSat(certificacionId: string, { fecha, motivo }: AnulacionEnLaSat): Promise<void> {
    const filas = await transaccionEnCurso()
      .update(certificacionesFel)
      .set({
        estadoSat: 'anulado',
        // Por donde se certificó es por donde se anuló.
        medioDeAnulacion: sql`case when ${certificacionesFel.medio} = 'certificador' then 'certificador' else 'transcripcion' end`,
        motivoDeAnulacionSat: motivo,
        // Al mediodía de Guatemala: con la medianoche UTC la columna generada daría el día anterior.
        anuladoEnLaSatEn: sql`(${fecha}::date + time '12:00') at time zone 'America/Guatemala'`,
      })
      .where(and(vigente(certificacionId), eq(certificacionesFel.estadoSat, 'vigente')))
      .returning({ id: certificacionesFel.id });
    exigirUna(filas);
  }

  /** La anota la respuesta de la SAT sobre la solicitud que la certificó; las notas y lo ya anulado no cambian. */
  async rechazarPorLaSat(solicitudId: string): Promise<void> {
    await transaccionEnCurso()
      .update(certificacionesFel)
      .set({ estadoSat: 'rechazado' })
      .where(and(eq(certificacionesFel.solicitudId, solicitudId), eq(certificacionesFel.estadoSat, 'vigente')));
  }

  async descartar(certificacionId: string): Promise<void> {
    const filas = await transaccionEnCurso()
      .update(certificacionesFel)
      .set({ descartadaEn: sql`now()` })
      .where(vigente(certificacionId))
      .returning({ id: certificacionesFel.id });
    exigirUna(filas);
  }
}
