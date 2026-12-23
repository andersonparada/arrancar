import { asc, eq } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { inmuebles } from '../../../empresas/infraestructura/persistencia/inmuebles.tablas.js';
import { localidades } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import { articulos } from '../../../inventarios/infraestructura/persistencia/articulos.tablas.js';
import { unidades } from '../../../inventarios/infraestructura/persistencia/unidades.tablas.js';
import { terceros } from '../../../terceros/infraestructura/persistencia/terceros.tablas.js';
import type {
  ArticuloParaElegirDto,
  OpcionDeCatalogoDto,
  ParcelaParaElegirDto,
  UnidadParaElegirDto,
} from '../../aplicacion/dto/catalogos.dto.js';
import type { ConsultasDeCatalogos } from '../../aplicacion/puertos/consultas-de-catalogos.js';
import { parcelas } from './parcelas.tablas.js';

/** Lee de Empresas, Terceros e Inventarios (con su seguridad por filas) lo que Parcelas ofrece para elegir. */
export class ConsultasDeCatalogosDrizzle implements ConsultasDeCatalogos {
  localidades(): Promise<OpcionDeCatalogoDto[]> {
    return transaccionEnCurso()
      .select({ id: localidades.id, nombre: localidades.nombre })
      .from(localidades)
      .where(eq(localidades.activo, true))
      .orderBy(asc(localidades.nombre));
  }

  inmuebles(): Promise<OpcionDeCatalogoDto[]> {
    return transaccionEnCurso()
      .select({ id: inmuebles.id, nombre: inmuebles.nombre })
      .from(inmuebles)
      .where(eq(inmuebles.activo, true))
      .orderBy(asc(inmuebles.nombre));
  }

  /** Los terceros son de la cuenta: la seguridad por cuenta deja ver solo los de la empresa activa. */
  contrapartes(): Promise<OpcionDeCatalogoDto[]> {
    return transaccionEnCurso()
      .select({ id: terceros.id, nombre: terceros.nombreMostrar })
      .from(terceros)
      .where(eq(terceros.activo, true))
      .orderBy(asc(terceros.nombreMostrar));
  }

  articulos(): Promise<ArticuloParaElegirDto[]> {
    return transaccionEnCurso()
      .select({
        id: articulos.id,
        codigo: articulos.codigo,
        nombre: articulos.nombre,
        unidadBaseId: articulos.unidadBaseId,
      })
      .from(articulos)
      .where(eq(articulos.activo, true))
      .orderBy(asc(articulos.nombre));
  }

  unidades(): Promise<UnidadParaElegirDto[]> {
    return transaccionEnCurso()
      .select({ id: unidades.id, nombre: unidades.nombre, simbolo: unidades.simbolo })
      .from(unidades)
      .where(eq(unidades.activo, true))
      .orderBy(asc(unidades.nombre));
  }

  parcelasActivas(): Promise<ParcelaParaElegirDto[]> {
    return transaccionEnCurso()
      .select({
        id: parcelas.id,
        localidadId: parcelas.localidadId,
        parcelaMadreId: parcelas.parcelaMadreId,
        codigo: parcelas.codigo,
        nombre: parcelas.nombre,
      })
      .from(parcelas)
      .where(eq(parcelas.activo, true))
      .orderBy(asc(parcelas.localidadId), asc(parcelas.codigo));
  }
}
