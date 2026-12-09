import { and, asc, eq, sql } from 'drizzle-orm';
import type { RepositorioDeVigencias } from '../../aplicacion/puertos/repositorio-de-vigencias.js';
import type { CircunscripcionDeDepartamento, NuevaCifra } from '../../dominio/cifras.js';
import { circunscripciones as t } from './circunscripciones.tablas.js';
import { RepositorioDeCifrasDrizzle } from './repositorio-de-cifras.drizzle.js';

const COLUMNAS = {
  id: t.id,
  departamentoCodigo: t.departamentoCodigo,
  circunscripcion: t.circunscripcion,
  vigenteDesde: t.vigenteDesde,
  version: t.version,
  fuente: t.fuente,
};

export class CircunscripcionesDrizzle
  extends RepositorioDeCifrasDrizzle
  implements RepositorioDeVigencias<CircunscripcionDeDepartamento>
{
  async listar(): Promise<CircunscripcionDeDepartamento[]> {
    const filas = await this.conexion
      .select(COLUMNAS)
      .from(t)
      .orderBy(asc(t.departamentoCodigo), asc(t.vigenteDesde), asc(t.version));
    return filas as CircunscripcionDeDepartamento[];
  }

  async agregar(nueva: NuevaCifra<CircunscripcionDeDepartamento>): Promise<CircunscripcionDeDepartamento> {
    const mismaCifra = and(eq(t.departamentoCodigo, nueva.departamentoCodigo), eq(t.vigenteDesde, nueva.vigenteDesde));
    const version = sql<number>`(select coalesce(max(${t.version}), 0) + 1 from ${t} where ${mismaCifra})`;
    const [fila] = await this.transaccion
      .insert(t)
      .values({ ...nueva, version })
      .returning(COLUMNAS);
    return fila as CircunscripcionDeDepartamento;
  }
}
