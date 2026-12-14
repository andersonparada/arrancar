import { asc, sql } from 'drizzle-orm';
import type { RepositorioDeVigencias } from '../../aplicacion/puertos/repositorio-de-vigencias.js';
import type { NuevaCifra, ParametroLegal } from '../../dominio/cifras.js';
import { parametrosLegales as t } from './parametros-legales.tablas.js';
import { RepositorioDeCifrasDrizzle } from './repositorio-de-cifras.drizzle.js';

const COLUMNAS = {
  id: t.id,
  clave: t.clave,
  vigenteDesde: t.vigenteDesde,
  version: t.version,
  valor: t.valor,
  fuente: t.fuente,
};

export class ParametrosLegalesDrizzle
  extends RepositorioDeCifrasDrizzle
  implements RepositorioDeVigencias<ParametroLegal>
{
  async listar(): Promise<ParametroLegal[]> {
    const filas = await this.conexion
      .select(COLUMNAS)
      .from(t)
      .orderBy(asc(t.clave), asc(t.vigenteDesde), asc(t.version));
    return filas as ParametroLegal[];
  }

  async agregar(nueva: NuevaCifra<ParametroLegal>): Promise<ParametroLegal> {
    const version = sql<number>`(select coalesce(max(${t.version}), 0) + 1 from ${t} where ${t.clave} = ${nueva.clave} and ${t.vigenteDesde} = ${nueva.vigenteDesde})`;
    const [fila] = await this.transaccion
      .insert(t)
      .values({ ...nueva, version })
      .returning(COLUMNAS);
    return fila as ParametroLegal;
  }
}
