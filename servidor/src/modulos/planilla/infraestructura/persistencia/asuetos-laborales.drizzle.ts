import { asc, eq, sql } from 'drizzle-orm';
import type { RepositorioDeVigencias } from '../../aplicacion/puertos/repositorio-de-vigencias.js';
import type { AsuetoLaboral, NuevaCifra } from '../../dominio/cifras.js';
import { asuetosLaborales as t } from './asuetos-laborales.tablas.js';
import { RepositorioDeCifrasDrizzle } from './repositorio-de-cifras.drizzle.js';

const COLUMNAS = {
  id: t.id,
  fecha: t.fecha,
  version: t.version,
  efecto: t.efecto,
  nombre: t.nombre,
  medioDia: t.medioDia,
  aplicaA: t.aplicaA,
  fuente: t.fuente,
};

export class AsuetosLaboralesDrizzle
  extends RepositorioDeCifrasDrizzle
  implements RepositorioDeVigencias<AsuetoLaboral>
{
  listar(): Promise<AsuetoLaboral[]> {
    return this.conexion.select(COLUMNAS).from(t).orderBy(asc(t.fecha), asc(t.version));
  }

  async agregar(nueva: NuevaCifra<AsuetoLaboral>): Promise<AsuetoLaboral> {
    const version = sql<number>`(select coalesce(max(${t.version}), 0) + 1 from ${t} where ${eq(t.fecha, nueva.fecha)})`;
    const [fila] = await this.transaccion
      .insert(t)
      .values({ ...nueva, version })
      .returning(COLUMNAS);
    return fila!;
  }
}
