import { and, eq, inArray, like, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  CatalogoSembrado,
  NombresDeGanado,
  SemillasDeCultivos,
} from '../../aplicacion/puertos/semillas-de-cultivos.js';
import type { Cultivo } from '../../dominio/cultivo.js';
import type { Destino } from '../../dominio/destino.js';
import type { Rubro } from '../../dominio/rubro.js';
import type { TipoDeLabor } from '../../dominio/tipo-de-labor.js';
import { mapeadorDeCultivo } from './cultivo.mapeador.js';
import { cultivos } from './cultivos.tablas.js';
import { mapeadorDeDestino } from './destino.mapeador.js';
import { destinos } from './destinos.tablas.js';
import { mapeadorDeRubro } from './rubro.mapeador.js';
import { rubros } from './rubros.tablas.js';
import { mapeadorDeTipoDeLabor } from './tipo-de-labor.mapeador.js';
import { siembrasDeCatalogos } from './siembras-de-catalogos.tablas.js';
import { tiposDeLabor } from './tipos-de-labor.tablas.js';

const PREFIJO_DEL_AVISO = 'aviso_de_ganado:';
const EMPRESA_DE_LA_TRANSACCION = sql`nullif(current_setting('app.empresa_id', true), '')::uuid`;

type CatalogoConActivo = typeof rubros | typeof tiposDeLabor | typeof destinos;

/**
 * Activa de la tabla lo que sigue como se sembró: inactivo, nunca actualizado y creado en la misma transacción que la
 * marca de su catálogo (así no toca lo que la empresa creó o cambió después).
 */
async function activarSinEditar(tabla: CatalogoConActivo, catalogo: CatalogoSembrado, nombres: readonly string[]) {
  const sembradoEl = sql`(select ${siembrasDeCatalogos.creadoEn} from ${siembrasDeCatalogos}
    where ${siembrasDeCatalogos.catalogo} = ${catalogo})`;
  const activados = await transaccionEnCurso()
    .update(tabla)
    .set({ activo: true })
    .where(
      and(
        inArray(tabla.nombre, [...nombres]),
        eq(tabla.activo, false),
        eq(tabla.actualizadoEn, tabla.creadoEn),
        eq(tabla.creadoEn, sembradoEl),
      ),
    )
    .returning({ nombre: tabla.nombre });
  return activados.map(({ nombre }) => nombre);
}

/** Las tablas tienen seguridad por empresa (RLS): ninguna consulta necesita filtrar por empresa. */
export class SemillasDeCultivosDrizzle implements SemillasDeCultivos {
  async reclamar(catalogo: CatalogoSembrado): Promise<boolean> {
    const reclamados = await transaccionEnCurso()
      .insert(siembrasDeCatalogos)
      .values({ empresaId: EMPRESA_DE_LA_TRANSACCION, catalogo })
      .onConflictDoNothing()
      .returning({ catalogo: siembrasDeCatalogos.catalogo });
    return reclamados.length > 0;
  }

  async sembrarRubros(nuevos: readonly Rubro[], tipos: readonly TipoDeLabor[]): Promise<void> {
    const insertados = await transaccionEnCurso()
      .insert(rubros)
      .values(nuevos.map((rubro) => mapeadorDeRubro.aFila(rubro)))
      .onConflictDoNothing()
      .returning({ id: rubros.id });
    // Si otra siembra llegó primero, sus rubros mandan y no se agregan tipos de labor que no encajarían.
    if (insertados.length < nuevos.length || tipos.length === 0) return;
    await transaccionEnCurso()
      .insert(tiposDeLabor)
      .values(tipos.map((tipo) => mapeadorDeTipoDeLabor.aFila(tipo)))
      .onConflictDoNothing();
  }

  async sembrarDestinos(nuevos: readonly Destino[]): Promise<void> {
    if (nuevos.length === 0) return;
    await transaccionEnCurso()
      .insert(destinos)
      .values(nuevos.map((destino) => mapeadorDeDestino.aFila(destino)))
      .onConflictDoNothing();
  }

  async sembrarCultivos(nuevos: readonly Cultivo[]): Promise<void> {
    if (nuevos.length === 0) return;
    await transaccionEnCurso()
      .insert(cultivos)
      .values(nuevos.map((cultivo) => mapeadorDeCultivo.aFila(cultivo)))
      .onConflictDoNothing();
  }

  async activarDeGanado(nombres: NombresDeGanado): Promise<string[]> {
    await activarSinEditar(rubros, 'rubros', nombres.rubros);
    await activarSinEditar(tiposDeLabor, 'rubros', nombres.tiposDeLabor);
    const activados = await activarSinEditar(destinos, 'destinos', nombres.destinos);
    return nombres.destinos.filter((nombre) => activados.includes(nombre));
  }

  async dejarAviso(activados: readonly string[]): Promise<void> {
    await transaccionEnCurso()
      .insert(siembrasDeCatalogos)
      .values({ empresaId: EMPRESA_DE_LA_TRANSACCION, catalogo: `${PREFIJO_DEL_AVISO}${activados.join('|')}` })
      .onConflictDoNothing();
  }

  async tomarAviso(): Promise<string[]> {
    const tomados = await transaccionEnCurso()
      .delete(siembrasDeCatalogos)
      .where(like(siembrasDeCatalogos.catalogo, `${PREFIJO_DEL_AVISO}%`))
      .returning({ catalogo: siembrasDeCatalogos.catalogo });
    return tomados.flatMap(({ catalogo }) => catalogo.slice(PREFIJO_DEL_AVISO.length).split('|'));
  }
}
