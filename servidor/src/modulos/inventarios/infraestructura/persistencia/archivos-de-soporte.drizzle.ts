import { and, eq } from 'drizzle-orm';
import { archivos } from '../../../core/archivos/infraestructura/persistencia/archivos.tablas.js';
import { deLaTransaccion } from '../../../core/base-datos/columnas.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { RECURSO_DE_AJUSTES } from '../../aplicacion/casos-uso/ajustes/dependencias-de-ajustes.js';
import { SoporteNoValido } from '../../aplicacion/errores-de-soporte-y-factura.js';
import type { ArchivosDeSoporte, HuellaDeArchivo } from '../../aplicacion/puertos/soporte-y-factura.js';
import { archivosDesligados } from './archivos-desligados.tablas.js';
import { lineasDeAjuste } from './lineas-de-ajuste.tablas.js';

/** Toma la fila del archivo: dos a la vez no pueden reclamar el mismo. */
async function bloquear(archivoId: string, usuarioId: string): Promise<void> {
  const condicion = and(
    eq(archivos.id, archivoId),
    eq(archivos.clase, 'documento'),
    eq(archivos.recursoDueno, RECURSO_DE_AJUSTES),
    eq(archivos.subidoPor, usuarioId),
  );
  const [fila] = await transaccionEnCurso().select({ id: archivos.id }).from(archivos).where(condicion).for('update');
  if (!fila) throw new SoporteNoValido();
}

export class ArchivosDeSoporteDrizzle implements ArchivosDeSoporte {
  async reclamar(archivoId: string, usuarioId: string): Promise<void> {
    await bloquear(archivoId, usuarioId);
    // En consultas posteriores al candado: ven lo que confirmó quien lo tenía.
    if (await this.sigueRespaldando(archivoId)) throw new SoporteNoValido();
  }

  async sigueRespaldando(archivoId: string): Promise<boolean> {
    const bd = transaccionEnCurso();
    const usado = await bd
      .select({ id: lineasDeAjuste.id })
      .from(lineasDeAjuste)
      .where(eq(lineasDeAjuste.soporteArchivoId, archivoId))
      .limit(1);
    const desligado = await bd
      .select({ id: archivosDesligados.archivoId })
      .from(archivosDesligados)
      .where(eq(archivosDesligados.archivoId, archivoId))
      .limit(1);
    return usado.length > 0 || desligado.length > 0;
  }

  async desligar(lineaId: string, archivoId: string): Promise<HuellaDeArchivo> {
    const bd = transaccionEnCurso();
    await bd
      .insert(archivosDesligados)
      .values({ empresaId: deLaTransaccion.empresa(), archivoId, lineaDeAjusteId: lineaId })
      .onConflictDoNothing();
    const [huella] = await bd
      .select({ sha256: archivos.sha256, sha256Recibido: archivos.sha256Recibido })
      .from(archivos)
      .where(eq(archivos.id, archivoId));
    return { archivoId, sha256: huella?.sha256 ?? null, sha256Recibido: huella?.sha256Recibido ?? null };
  }
}
