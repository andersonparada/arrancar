import { and, asc, count, desc, eq, getTableColumns, gte, lt, sql } from 'drizzle-orm';
import { aCentavos, deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { ConteoNuevo, FilaDeConteo, RepositorioDeConteos } from '../../aplicacion/puertos/puertos-de-conteos.js';
import type { ConteoDeValores } from '../../dominio/conteos/conteo.js';
import { conteosDeValores as tabla } from './conteos-de-valores.tablas.js';
import { nombreDe } from './directos-del-rango.consulta.js';

const consulta = () =>
  transaccionEnCurso()
    .select({ conteo: getTableColumns(tabla), registradoPor: nombreDe(tabla.creadoPor) })
    .from(tabla);

function aFila({ conteo, registradoPor }: Awaited<ReturnType<typeof consulta>>[number]): FilaDeConteo {
  const { id, fecha, contadoPor } = conteo;
  return {
    conteo: {
      ...{ id, fecha, contadoPor, contadoEn: conteo.contadoEn.toISOString(), registradoPorId: conteo.creadoPor! },
      contadoCentavos: aCentavos(conteo.efectivoContado),
      esperadoCentavos: aCentavos(conteo.efectivoEsperado),
    },
    registradoPor,
  };
}

export class RepositorioDeConteosDrizzle implements RepositorioDeConteos {
  async agregar({ contadoCentavos, esperadoCentavos, ...conteo }: ConteoNuevo): Promise<void> {
    await transaccionEnCurso()
      .insert(tabla)
      .values({
        ...conteo,
        empresaId: sql<string>`nullif(current_setting('app.empresa_id', true), '')::uuid`,
        contadoEn: sql`clock_timestamp()`,
        efectivoContado: deCentavos(contadoCentavos),
        efectivoEsperado: deCentavos(esperadoCentavos),
        diferenciaDeEfectivo: deCentavos(contadoCentavos - esperadoCentavos),
      });
  }

  async porClave(clave: string) {
    const [fila] = await transaccionEnCurso()
      .select({ id: tabla.id, hashDelContenido: tabla.hashDelContenido })
      .from(tabla)
      .where(eq(tabla.claveDeIdempotencia, clave));
    return fila ?? null;
  }

  async buscar(id: string): Promise<FilaDeConteo | null> {
    const [fila] = await consulta().where(eq(tabla.id, id));
    return fila ? aFila(fila) : null;
  }

  async listar({ pagina, limite }: { pagina: number; limite: number }) {
    const filas = await consulta()
      .orderBy(desc(tabla.contadoEn))
      .limit(limite)
      .offset((pagina - 1) * limite);
    const [{ total } = { total: 0 }] = await transaccionEnCurso().select({ total: count() }).from(tabla);
    return { filas: filas.map(aFila), total };
  }

  async ultimoId(): Promise<string | null> {
    const [fila] = await transaccionEnCurso()
      .select({ id: tabla.id })
      .from(tabla)
      .orderBy(desc(tabla.contadoEn))
      .limit(1);
    return fila?.id ?? null;
  }

  async fechaDelPrimero(): Promise<string | null> {
    const [fila] = await transaccionEnCurso()
      .select({ fecha: tabla.fecha })
      .from(tabla)
      .orderBy(asc(tabla.contadoEn))
      .limit(1);
    return fila?.fecha ?? null;
  }

  async esElPrimeroDeSuMes({ fecha, contadoEn }: ConteoDeValores): Promise<boolean> {
    const [anterior] = await transaccionEnCurso()
      .select({ id: tabla.id })
      .from(tabla)
      .where(and(gte(tabla.fecha, `${fecha.slice(0, 7)}-01`), lt(tabla.contadoEn, new Date(contadoEn))))
      .limit(1);
    return anterior === undefined;
  }
}
