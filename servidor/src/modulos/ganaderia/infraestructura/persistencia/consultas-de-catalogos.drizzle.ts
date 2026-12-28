import { asc, eq } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { localidades } from '../../../empresas/infraestructura/persistencia/localidades.tablas.js';
import { articulos } from '../../../inventarios/infraestructura/persistencia/articulos.tablas.js';
import { terceros } from '../../../terceros/infraestructura/persistencia/terceros.tablas.js';
import { parcelas } from '../../../parcelas/infraestructura/persistencia/parcelas.tablas.js';
import type {
  ArticuloParaElegirDto,
  InstalacionParaElegirDto,
  OpcionDeCatalogoDto,
  PotreroParaElegirDto,
  ProductoParaAplicarDto,
  RazaParaElegirDto,
} from '../../aplicacion/dto/catalogos.dto.js';
import type { ConsultasDeCatalogosDeGanaderia } from '../../aplicacion/puertos/consultas-de-catalogos.js';
import { fierros } from './fierros.tablas.js';
import { instalaciones } from './instalaciones.tablas.js';
import { cabezasEnInstalacion } from './ocupacion-de-instalaciones.js';
import { parcelasDePastoreo } from './parcelas-de-pastoreo.js';
import { productosSanitarios } from './productos-sanitarios.tablas.js';
import { razas } from './razas.tablas.js';

/** Lee de Empresas, Terceros e Inventarios lo que Ganadería ofrece para elegir, con la seguridad de cada tabla. */
export class ConsultasDeCatalogosDeGanaderiaDrizzle implements ConsultasDeCatalogosDeGanaderia {
  instalaciones(): Promise<InstalacionParaElegirDto[]> {
    return transaccionEnCurso()
      .select({
        id: instalaciones.id,
        nombre: instalaciones.nombre,
        localidadId: instalaciones.localidadId,
        tipo: instalaciones.tipo,
        capacidad: instalaciones.capacidad,
        cabezas: cabezasEnInstalacion(instalaciones.id),
      })
      .from(instalaciones)
      .innerJoin(localidades, eq(localidades.id, instalaciones.localidadId))
      .where(eq(instalaciones.activo, true))
      .orderBy(asc(instalaciones.nombre));
  }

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

  async parcelas(fecha: string): Promise<PotreroParaElegirDto[]> {
    const dePastoreo = await parcelasDePastoreo(fecha);
    const filas = await transaccionEnCurso()
      .select({ id: parcelas.id, nombre: parcelas.nombre, localidadId: parcelas.localidadId })
      .from(parcelas)
      .where(eq(parcelas.activo, true))
      .orderBy(asc(parcelas.nombre));
    const marcadas = filas.map((fila) => ({ ...fila, dePastoreo: dePastoreo.has(fila.id) }));
    return marcadas.sort((a, b) => Number(b.dePastoreo) - Number(a.dePastoreo));
  }

  async razas(): Promise<RazaParaElegirDto[]> {
    return transaccionEnCurso()
      .select({ id: razas.id, nombre: razas.nombre, especie: razas.especie })
      .from(razas)
      .where(eq(razas.activo, true))
      .orderBy(asc(razas.nombre));
  }

  fierros(): Promise<OpcionDeCatalogoDto[]> {
    return transaccionEnCurso()
      .select({ id: fierros.id, nombre: fierros.nombre })
      .from(fierros)
      .where(eq(fierros.activo, true))
      .orderBy(asc(fierros.nombre));
  }

  productosSanitarios(): Promise<ProductoParaAplicarDto[]> {
    return transaccionEnCurso()
      .select({
        id: productosSanitarios.id,
        nombre: productosSanitarios.nombre,
        diasDeRetiroDeLeche: productosSanitarios.diasDeRetiroDeLeche,
        diasDeRetiroDeCarne: productosSanitarios.diasDeRetiroDeCarne,
        dosisSugerida: productosSanitarios.dosisSugerida,
        unidadDeDosis: productosSanitarios.unidadDeDosis,
        articuloId: productosSanitarios.articuloId,
      })
      .from(productosSanitarios)
      .where(eq(productosSanitarios.activo, true))
      .orderBy(asc(productosSanitarios.nombre));
  }
}
