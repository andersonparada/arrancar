import { and, asc, desc, eq, lt } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { TarjetaDeLaPantalla } from '../../aplicacion/dto/dia-de-cuadrilla.dto.js';
import type { CuadrillaDeLaPropuesta } from '../../aplicacion/puertos/puertos-de-dias.js';
import { diasDeCuadrilla } from './dias-de-cuadrilla.tablas.js';
import { formasDeLabor, labores } from './labores.tablas.js';
import { renglonesDelDia, tarjetasDelDia } from './tarjetas-del-dia.tablas.js';

async function ultimoDia({ cuadrillaId, localidadId, fecha }: CuadrillaDeLaPropuesta): Promise<string | null> {
  const d = diasDeCuadrilla;
  const [fila] = await transaccionEnCurso()
    .select({ id: d.id })
    .from(d)
    .where(
      and(eq(d.cuadrillaId, cuadrillaId), eq(d.localidadId, localidadId), eq(d.estado, 'vigente'), lt(d.fecha, fecha)),
    )
    .orderBy(desc(d.fecha))
    .limit(1);
  return fila?.id ?? null;
}

/** Una fila por persona en cada tarjeta vigente cuya labor y forma siguen activas. */
function filasDe(diaId: string) {
  const t = tarjetasDelDia;
  return transaccionEnCurso()
    .select({
      id: t.id,
      formaDeLaborId: t.formaDeLaborId,
      orden: t.orden,
      dondeTexto: t.textoDelLugar,
      lugar: t.lugar,
      modoDeCantidad: t.modoDeCantidad,
      cadaUnoEnLoSuyo: t.cadaUnoEnLoSuyo,
      persona: renglonesDelDia.trabajadorId,
    })
    .from(t)
    .innerJoin(formasDeLabor, and(eq(formasDeLabor.id, t.formaDeLaborId), eq(formasDeLabor.activo, true)))
    .innerJoin(labores, and(eq(labores.id, formasDeLabor.laborId), eq(labores.activo, true)))
    .innerJoin(renglonesDelDia, and(eq(renglonesDelDia.tarjetaId, t.id), eq(renglonesDelDia.vigente, true)))
    .where(and(eq(t.diaId, diaId), eq(t.vigente, true)))
    .orderBy(asc(t.orden), asc(t.id));
}

/** Las labores del último día, con su gente y sin cantidades. */
export async function tarjetasDelUltimoDia(de: CuadrillaDeLaPropuesta): Promise<TarjetaDeLaPantalla[]> {
  const diaId = await ultimoDia(de);
  if (!diaId) return [];
  const tarjetas = new Map<string, TarjetaDeLaPantalla>();
  for (const { id, persona, lugar, ...tarjeta } of await filasDe(diaId)) {
    // Con lugar, el texto no se propone: lo arma Cultivos al anotar.
    const actual = tarjetas.get(id) ?? { ...tarjeta, ...(lugar ? { lugar, dondeTexto: null } : {}), personas: [] };
    actual.personas.push(persona);
    tarjetas.set(id, actual);
  }
  return [...tarjetas.values()];
}
