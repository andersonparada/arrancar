import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { SemillasDeCultivos } from '../../aplicacion/puertos/semillas-de-cultivos.js';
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
import { tiposDeLabor } from './tipos-de-labor.tablas.js';

/** Las tablas tienen seguridad por empresa (RLS): ninguna consulta necesita filtrar por empresa. */
export class SemillasDeCultivosDrizzle implements SemillasDeCultivos {
  async hayRubros(): Promise<boolean> {
    const [fila] = await transaccionEnCurso().select({ id: rubros.id }).from(rubros).limit(1);
    return fila !== undefined;
  }

  async hayDestinos(): Promise<boolean> {
    const [fila] = await transaccionEnCurso().select({ id: destinos.id }).from(destinos).limit(1);
    return fila !== undefined;
  }

  async hayCultivos(): Promise<boolean> {
    const [fila] = await transaccionEnCurso().select({ id: cultivos.id }).from(cultivos).limit(1);
    return fila !== undefined;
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
}
