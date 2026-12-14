import { and, asc, eq, sql } from 'drizzle-orm';
import type { RepositorioDeVigencias } from '../../aplicacion/puertos/repositorio-de-vigencias.js';
import type { NuevaCifra, SalarioMinimo } from '../../dominio/cifras.js';
import { RepositorioDeCifrasDrizzle } from './repositorio-de-cifras.drizzle.js';
import { salariosMinimos as t } from './salarios-minimos.tablas.js';

const COLUMNAS = {
  id: t.id,
  actividad: t.actividad,
  circunscripcion: t.circunscripcion,
  vigenteDesde: t.vigenteDesde,
  version: t.version,
  diario: t.diario,
  mensual: t.mensual,
  fuente: t.fuente,
};

export class SalariosMinimosDrizzle
  extends RepositorioDeCifrasDrizzle
  implements RepositorioDeVigencias<SalarioMinimo>
{
  async listar(): Promise<SalarioMinimo[]> {
    const filas = await this.conexion
      .select(COLUMNAS)
      .from(t)
      .orderBy(asc(t.actividad), asc(t.circunscripcion), asc(t.vigenteDesde), asc(t.version));
    return filas as SalarioMinimo[];
  }

  async agregar(nueva: NuevaCifra<SalarioMinimo>): Promise<SalarioMinimo> {
    const mismaCifra = and(
      eq(t.actividad, nueva.actividad),
      eq(t.circunscripcion, nueva.circunscripcion),
      eq(t.vigenteDesde, nueva.vigenteDesde),
    );
    const version = sql<number>`(select coalesce(max(${t.version}), 0) + 1 from ${t} where ${mismaCifra})`;
    const [fila] = await this.transaccion
      .insert(t)
      .values({ ...nueva, version })
      .returning(COLUMNAS);
    return fila as SalarioMinimo;
  }
}
