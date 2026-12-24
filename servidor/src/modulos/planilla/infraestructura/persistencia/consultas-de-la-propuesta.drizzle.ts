import { and, asc, between, eq } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type * as puertos from '../../aplicacion/puertos/puertos-de-dias.js';
import { diasDeCuadrilla } from './dias-de-cuadrilla.tablas.js';
import { formasDeLabor, labores } from './labores.tablas.js';
import { cantidadesDeAntes, gentePosteriorDesde, ultimoConGente } from './antes-del-dia.sql.js';
import { contratadosQueCoinciden, cuadrillasParaElDia } from './apoyo-del-dia.drizzle.js';
import { personasPropuestas } from './personas-propuestas.sql.js';
import { tarjetasDelUltimoDia } from './tarjetas-del-ultimo-dia.drizzle.js';

export class ConsultasDeLaPropuestaDrizzle implements puertos.ConsultasDeLaPropuesta {
  personas(de: puertos.CuadrillaDeLaPropuesta) {
    return personasPropuestas(de);
  }

  ultimoConGente(de: puertos.CuadrillaDeLaPropuesta) {
    return ultimoConGente(de);
  }

  gentePosteriorDesde(de: puertos.CuadrillaDeLaPropuesta) {
    return gentePosteriorDesde(de);
  }

  cantidadesDeAntes(de: puertos.CuadrillaDeLaPropuesta, desde: string) {
    return cantidadesDeAntes(de, desde);
  }

  tarjetas(de: puertos.CuadrillaDeLaPropuesta) {
    return tarjetasDelUltimoDia(de);
  }

  async formas(): Promise<puertos.FormaPropuesta[]> {
    const f = formasDeLabor;
    return transaccionEnCurso()
      .select({
        formaDeLaborId: f.id,
        laborId: labores.id,
        destinoDelCosto: labores.destinoDelCosto,
        labor: labores.nombre,
        variante: f.variante,
        forma: f.forma,
        unidad: f.unidad,
        seSumaAlDia: f.seSumaAlDia,
        cantidadPropuesta: f.cantidadPropuesta,
        usaJornalDeLaPersona: f.usaJornalDeLaPersona,
      })
      .from(f)
      .innerJoin(labores, eq(labores.id, f.laborId))
      .where(and(eq(f.activo, true), eq(labores.activo, true)))
      .orderBy(asc(labores.nombre), asc(f.creadoEn));
  }

  cuadrillas() {
    return cuadrillasParaElDia();
  }

  contratadosQueCoinciden(buscar: string, fecha: string) {
    return contratadosQueCoinciden(buscar, fecha);
  }

  async diasEntre({ cuadrillaId, localidadId, fecha }: puertos.CuadrillaDeLaPropuesta, desde: string) {
    const d = diasDeCuadrilla;
    return transaccionEnCurso()
      .select({ diaId: d.id, fecha: d.fecha })
      .from(d)
      .where(
        and(
          eq(d.cuadrillaId, cuadrillaId),
          eq(d.localidadId, localidadId),
          eq(d.estado, 'vigente'),
          between(d.fecha, desde, fecha),
        ),
      );
  }
}
