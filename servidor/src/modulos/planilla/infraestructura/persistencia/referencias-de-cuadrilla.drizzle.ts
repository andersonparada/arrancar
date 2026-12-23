import { and, eq, gte, isNull, lte, or } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { terceros } from '../../../terceros/infraestructura/persistencia/terceros.tablas.js';
import type { ReferenciasDeCuadrilla } from '../../aplicacion/puertos/puertos-de-cuadrillas.js';
import { ConsultasDeNovedadesDrizzle } from './consultas-de-novedades.drizzle.js';
import { puestos } from './puestos.tablas.js';
import { relacionesLaborales } from './relaciones-laborales.tablas.js';

export class ReferenciasDeCuadrillaDrizzle implements ReferenciasDeCuadrilla {
  private readonly novedades = new ConsultasDeNovedadesDrizzle();

  concepto(conceptoId: string) {
    return this.novedades.concepto(conceptoId);
  }

  async puesto(puestoId: string): Promise<{ activo: boolean } | null> {
    const [fila] = await transaccionEnCurso()
      .select({ activo: puestos.activo })
      .from(puestos)
      .where(eq(puestos.id, puestoId));
    return fila ?? null;
  }

  async tieneRelacionVigente(trabajadorId: string, fecha: string): Promise<boolean> {
    const filas = await transaccionEnCurso()
      .select({ id: relacionesLaborales.id })
      .from(relacionesLaborales)
      .where(
        and(
          eq(relacionesLaborales.trabajadorId, trabajadorId),
          lte(relacionesLaborales.fechaDeInicio, fecha),
          or(isNull(relacionesLaborales.fechaDeFin), gte(relacionesLaborales.fechaDeFin, fecha)),
        ),
      )
      .limit(1);
    return filas.length > 0;
  }

  async esContratistaActivo(terceroId: string): Promise<boolean> {
    const [fila] = await transaccionEnCurso()
      .select({ activo: terceros.activo })
      .from(terceros)
      .where(eq(terceros.id, terceroId));
    return fila?.activo ?? false;
  }
}
