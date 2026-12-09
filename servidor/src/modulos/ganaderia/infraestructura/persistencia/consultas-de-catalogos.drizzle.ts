import { asc, eq } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { localidades } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import { articulos } from '../../../inventarios/infraestructura/persistencia/articulos.tablas.js';
import { terceros } from '../../../terceros/infraestructura/persistencia/terceros.tablas.js';
import type { ArticuloParaElegirDto, OpcionDeCatalogoDto } from '../../aplicacion/dto/catalogos.dto.js';
import type { ConsultasDeCatalogosDeGanaderia } from '../../aplicacion/puertos/consultas-de-catalogos.js';

/** Lee de Empresas, Terceros e Inventarios lo que Ganadería ofrece para elegir, con la seguridad de cada tabla. */
export class ConsultasDeCatalogosDeGanaderiaDrizzle implements ConsultasDeCatalogosDeGanaderia {
  fincas(): Promise<OpcionDeCatalogoDto[]> {
    return transaccionEnCurso()
      .select({ id: localidades.id, nombre: localidades.nombre })
      .from(localidades)
      .where(eq(localidades.activo, true))
      .orderBy(asc(localidades.nombre));
  }

  terceros(): Promise<OpcionDeCatalogoDto[]> {
    return transaccionEnCurso()
      .select({ id: terceros.id, nombre: terceros.nombreMostrar })
      .from(terceros)
      .where(eq(terceros.activo, true))
      .orderBy(asc(terceros.nombreMostrar));
  }

  articulos(): Promise<ArticuloParaElegirDto[]> {
    return transaccionEnCurso()
      .select({ id: articulos.id, codigo: articulos.codigo, nombre: articulos.nombre })
      .from(articulos)
      .where(eq(articulos.activo, true))
      .orderBy(asc(articulos.nombre));
  }
}
