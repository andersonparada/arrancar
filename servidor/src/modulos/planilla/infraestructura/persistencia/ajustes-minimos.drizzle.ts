import { asc, eq } from 'drizzle-orm';
import { deLaTransaccion } from '../../../core/base-datos/columnas.js';
import { aCentavos, deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { RepositorioDeAjustesMinimos } from '../../aplicacion/puertos/puertos-de-la-cuota-minima.js';
import type { AjusteDePersona } from '../../dominio/declaraciones/datos-de-la-cuota-minima.js';
import { ajustesMinimos } from './ajustes-minimos.tablas.js';

type Fila = typeof ajustesMinimos.$inferSelect;

function ajusteDeLaFila(fila: Fila): AjusteDePersona {
  const { trabajadorId, nombre, destino, localidadId, actividad, circunscripcion } = fila;
  const { diasDeRelacion, diasDelPeriodo, calculado, revisar } = fila;
  return {
    ...{ trabajadorId, nombre, destino, localidadId, actividad, circunscripcion },
    ...{ diasDeRelacion, diasDelPeriodo, calculado, revisar },
    salarioCentavos: aCentavos(fila.salario),
    cuotasCentavos: aCentavos(fila.cuotas),
    baseCentavos: aCentavos(fila.base),
    baseMesCompletoCentavos: aCentavos(fila.baseMesCompleto),
    ajusteCentavos: aCentavos(fila.ajuste),
    ajusteMaximoCentavos: aCentavos(fila.ajusteMaximo),
  };
}

function filaDe(declaracionId: string, persona: AjusteDePersona) {
  const { salarioCentavos, cuotasCentavos, baseCentavos, baseMesCompletoCentavos, ...resto } = persona;
  const { ajusteCentavos, ajusteMaximoCentavos, ...datos } = resto;
  return {
    ...datos,
    empresaId: deLaTransaccion.empresa(),
    declaracionId,
    salario: deCentavos(salarioCentavos),
    cuotas: deCentavos(cuotasCentavos),
    base: deCentavos(baseCentavos),
    baseMesCompleto: deCentavos(baseMesCompletoCentavos),
    ajuste: deCentavos(ajusteCentavos),
    ajusteMaximo: deCentavos(ajusteMaximoCentavos),
  };
}

/** El detalle por persona del estimado; la seguridad por empresa (RLS) la pone la base. */
export class RepositorioDeAjustesMinimosDrizzle implements RepositorioDeAjustesMinimos {
  async agregar(declaracionId: string, personas: readonly AjusteDePersona[]): Promise<void> {
    if (personas.length === 0) return;
    await transaccionEnCurso()
      .insert(ajustesMinimos)
      .values(personas.map((persona) => filaDe(declaracionId, persona)));
  }

  async deLaDeclaracion(declaracionId: string): Promise<AjusteDePersona[]> {
    const filas = await transaccionEnCurso()
      .select()
      .from(ajustesMinimos)
      .where(eq(ajustesMinimos.declaracionId, declaracionId))
      .orderBy(asc(ajustesMinimos.nombre), asc(ajustesMinimos.trabajadorId));
    return filas.map(ajusteDeLaFila);
  }
}
