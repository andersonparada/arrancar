import { and, asc, desc, eq, exists, lt } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { TarjetaDeLaPantalla } from '../../aplicacion/dto/dia-de-cuadrilla.dto.js';
import type { CuadrillaDeLaPropuesta } from '../../aplicacion/puertos/puertos-de-dias.js';
import { diasDeCuadrilla } from './dias-de-cuadrilla.tablas.js';
import { formasDeLabor, labores } from './labores.tablas.js';
import { renglonesDelDia, tarjetasDelDia } from './tarjetas-del-dia.tablas.js';

/** El último día que tuvo labores: uno de «Nadie trabajó» no borra lo que se venía haciendo. */
async function ultimoDia({ cuadrillaId, localidadId, fecha }: CuadrillaDeLaPropuesta) {
  const d = diasDeCuadrilla;
  const t = tarjetasDelDia;
  const conLabores = transaccionEnCurso()
    .select({ id: t.id })
    .from(t)
    .innerJoin(renglonesDelDia, and(eq(renglonesDelDia.tarjetaId, t.id), eq(renglonesDelDia.vigente, true)))
    .where(and(eq(t.diaId, d.id), eq(t.vigente, true)));
  const [fila] = await transaccionEnCurso()
    .select({ id: d.id })
    .from(d)
    .where(
      and(
        eq(d.cuadrillaId, cuadrillaId),
        eq(d.localidadId, localidadId),
        eq(d.estado, 'vigente'),
        lt(d.fecha, fecha),
        exists(conLabores),
      ),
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
      generalElegido: t.generalElegido,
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
  const dia = await ultimoDia(de);
  if (!dia) return [];
  const tarjetas = new Map<string, TarjetaDeLaPantalla>();
  for (const { id, persona, lugar, generalElegido, ...tarjeta } of await filasDe(dia)) {
    // Con lugar, el texto no se propone: lo arma Cultivos al anotar.
    const enLugar = lugar ? { lugar, dondeTexto: null } : {};
    const general = generalElegido ? { general: true as const } : {};
    const actual = tarjetas.get(id) ?? { ...tarjeta, ...enLugar, ...general, personas: [] };
    actual.personas.push(persona);
    tarjetas.set(id, actual);
  }
  return [...tarjetas.values()];
}
