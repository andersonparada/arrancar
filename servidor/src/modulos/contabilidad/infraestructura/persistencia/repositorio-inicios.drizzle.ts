import { and, eq, not, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { Identificador } from '../../../core/compartido/dominio/identificador.js';
import type { BloqueoDelInicio, RepositorioInicios } from '../../aplicacion/puertos/repositorio-inicios.js';
import { InicioContable } from '../../dominio/inicio.js';
import { inicios } from './inicios.tablas.js';
import { tomarCandadoDeContabilizar } from './repositorio-de-hechos.drizzle.js';
import { partidas } from './partidas.tablas.js';

type Fila = typeof inicios.$inferSelect;

/** Las aperturas de los módulos no cuentan: el inicio las cancela y las arma otra vez al cambiar de fecha. */
const deAperturaDeModulo = sql`(${partidas.tipo} = 'apertura' and ${partidas.origenModulo} is not null)`;

function aEntidad(fila: Fila): InicioContable {
  return InicioContable.reconstruir({
    empresaId: Identificador.desde(fila.empresaId),
    fecha: fila.fecha,
    caso: fila.caso,
    mascara: fila.mascara,
    plantilla: fila.plantilla,
    firmaRepresentante: fila.firmaRepresentante,
    firmaContador: fila.firmaContador,
    registroDelContador: fila.registroDelContador,
    iniciadaEn: fila.iniciadaEn,
    iniciadaPor: fila.iniciadaPor,
    modulosDeLaApertura: fila.modulosDeLaApertura,
    armadasEn: fila.armadasEn,
  });
}

function aFila(inicio: InicioContable): typeof inicios.$inferInsert {
  const { empresaId, ...datos } = inicio.instantanea();
  return { ...datos, empresaId: empresaId.valor };
}

/** La tabla tiene seguridad por empresa (RLS): solo se ve la fila de la empresa activa. */
export class RepositorioIniciosDrizzle implements RepositorioInicios {
  async obtener(bloqueo?: BloqueoDelInicio): Promise<InicioContable | null> {
    if (bloqueo === 'exclusivo') await tomarCandadoDeContabilizar();
    const consulta = transaccionEnCurso().select().from(inicios).limit(1);
    const [fila] = await (bloqueo ? consulta.for(bloqueo === 'exclusivo' ? 'update' : 'share') : consulta);
    return fila ? aEntidad(fila) : null;
  }

  async bloquearContabilizacion(): Promise<void> {
    await tomarCandadoDeContabilizar();
  }

  async hayPartidasContabilizadas(): Promise<boolean> {
    const [fila] = await transaccionEnCurso()
      .select({ id: partidas.id })
      .from(partidas)
      .where(and(eq(partidas.estado, 'contabilizada'), not(deAperturaDeModulo)))
      .limit(1);
    return fila !== undefined;
  }

  async agregar(inicio: InicioContable): Promise<void> {
    await transaccionEnCurso().insert(inicios).values(aFila(inicio));
  }

  async guardar(inicio: InicioContable): Promise<void> {
    const fila = aFila(inicio);
    await transaccionEnCurso().update(inicios).set(fila).where(eq(inicios.empresaId, fila.empresaId));
  }
}
