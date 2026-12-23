import { and, eq, isNull } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { AsistenteGuardado, RepositorioDeReparto } from '../../aplicacion/puertos/puertos-de-reparto.js';
import type { Novedad } from '../../dominio/novedad.js';
import { asistentesDeJornada } from './asistentes-de-jornada.tablas.js';
import { bloquearPersonas } from './bloquear-personas.js';
import { novedades } from './novedades.tablas.js';
import { RepositorioDeNovedadesDrizzle } from './repositorio-de-novedades.drizzle.js';

const vigentesDe = (jornadaId: string) =>
  and(eq(asistentesDeJornada.jornadaId, jornadaId), eq(asistentesDeJornada.vigente, true));

const novedadesDe = (jornadaId: string) =>
  and(eq(novedades.documentoDeOrigenId, jornadaId), eq(novedades.origen, 'cuadrilla'), eq(novedades.estado, 'vigente'));

export class RepositorioDeRepartoDrizzle implements RepositorioDeReparto {
  private readonly repositorioDeNovedades = new RepositorioDeNovedadesDrizzle();

  asistentesVigentes(jornadaId: string): Promise<AsistenteGuardado[]> {
    return transaccionEnCurso().select().from(asistentesDeJornada).where(vigentesDe(jornadaId));
  }

  async gruposDeSusNovedades(jornadaId: string): Promise<string[]> {
    const filas = await transaccionEnCurso()
      .selectDistinct({ grupo: novedades.grupoDePagoId })
      .from(novedades)
      .where(novedadesDe(jornadaId));
    return filas.map(({ grupo }) => grupo);
  }

  async anularNovedades(jornadaId: string): Promise<number> {
    const anuladas = await transaccionEnCurso()
      .update(novedades)
      .set({ estado: 'anulada' })
      .where(and(novedadesDe(jornadaId), isNull(novedades.planillaId)))
      .returning({ id: novedades.id });
    return anuladas.length;
  }

  async retirar(jornadaId: string): Promise<void> {
    await transaccionEnCurso().update(asistentesDeJornada).set({ vigente: false }).where(vigentesDe(jornadaId));
  }

  async agregar(asistentes: AsistenteGuardado[]): Promise<void> {
    if (asistentes.length === 0) return;
    await transaccionEnCurso().insert(asistentesDeJornada).values(asistentes);
  }

  agregarNovedades(lista: Novedad[]): Promise<void> {
    return this.repositorioDeNovedades.agregarVarias(lista);
  }

  bloquearPersonas(trabajadorIds: string[]): Promise<void> {
    return bloquearPersonas(trabajadorIds);
  }
}
