import { and, asc, eq, sql } from 'drizzle-orm';
import type { RepositorioDeVigencias } from '../../aplicacion/puertos/repositorio-de-vigencias.js';
import type { EscalonDeSuspension, NuevaCifra } from '../../dominio/cifras.js';
import { escalaDeSuspensionSinIgss as t } from './escala-de-suspension-sin-igss.tablas.js';
import { RepositorioDeCifrasDrizzle } from './repositorio-de-cifras.drizzle.js';

const COLUMNAS = {
  id: t.id,
  antiguedadMinimaMeses: t.antiguedadMinimaMeses,
  mesesCubiertos: t.mesesCubiertos,
  comparacion: t.comparacion,
  porcentaje: t.porcentaje,
  vigenteDesde: t.vigenteDesde,
  version: t.version,
  fuente: t.fuente,
};

export class EscalaDeSuspensionDrizzle
  extends RepositorioDeCifrasDrizzle
  implements RepositorioDeVigencias<EscalonDeSuspension>
{
  async listar(): Promise<EscalonDeSuspension[]> {
    return this.conexion
      .select(COLUMNAS)
      .from(t)
      .orderBy(asc(t.antiguedadMinimaMeses), asc(t.vigenteDesde), asc(t.version));
  }

  async agregar(nueva: NuevaCifra<EscalonDeSuspension>): Promise<EscalonDeSuspension> {
    const mismaCifra = and(
      eq(t.antiguedadMinimaMeses, nueva.antiguedadMinimaMeses),
      eq(t.vigenteDesde, nueva.vigenteDesde),
    );
    const version = sql<number>`(select coalesce(max(${t.version}), 0) + 1 from ${t} where ${mismaCifra})`;
    const [fila] = await this.transaccion
      .insert(t)
      .values({ ...nueva, version })
      .returning(COLUMNAS);
    return fila!;
  }
}
