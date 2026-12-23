import { and, eq, inArray } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { terceros } from '../../../terceros/infraestructura/persistencia/terceros.tablas.js';
import type { PersonaSugeridaDto } from '../../aplicacion/dto/jornada-de-cuadrilla.dto.js';
import type {
  CondicionDelReparto,
  ConsultaDeSugeridas,
  ConsultasDelReparto,
} from '../../aplicacion/puertos/puertos-de-reparto.js';
import { conceptosDeCondicion } from './conceptos-de-condicion.tablas.js';
import { conceptos } from './conceptos.tablas.js';
import { condiciones } from './condiciones.tablas.js';
import { conSuRelacion, vigenteEnLaFecha } from './condiciones-de-la-fecha.sql.js';
import { jornadasAnteriores, sinRelacionEnLaFecha } from './datos-para-el-reparto.drizzle.js';
import { registradoDeVarios } from './registrado-en-la-fecha.drizzle.js';
import { relacionesLaborales } from './relaciones-laborales.tablas.js';
import { personasSugeridas } from './personas-sugeridas.drizzle.js';
import { trabajadores } from './trabajadores.tablas.js';

async function conceptosAsignados(condicionIds: string[]) {
  if (condicionIds.length === 0) return [];
  return transaccionEnCurso()
    .select({
      condicionId: conceptosDeCondicion.condicionId,
      conceptoId: conceptosDeCondicion.conceptoId,
      valor: conceptosDeCondicion.valor,
      formaDeCalculo: conceptos.formaDeCalculo,
      naturaleza: conceptos.naturaleza,
    })
    .from(conceptosDeCondicion)
    .innerJoin(conceptos, eq(conceptos.id, conceptosDeCondicion.conceptoId))
    .where(inArray(conceptosDeCondicion.condicionId, condicionIds));
}

export class ConsultasDelRepartoDrizzle implements ConsultasDelReparto {
  async condicionesDeLaFecha(trabajadorIds: string[], fecha: string): Promise<Map<string, CondicionDelReparto>> {
    if (trabajadorIds.length === 0) return new Map();
    const filas = await transaccionEnCurso()
      .select({
        trabajadorId: relacionesLaborales.trabajadorId,
        condicionId: condiciones.id,
        localidadId: condiciones.localidadId,
        grupoDePagoId: condiciones.grupoDePagoId,
        tipoDePago: condiciones.tipoDePago,
      })
      .from(condiciones)
      .innerJoin(relacionesLaborales, conSuRelacion)
      .where(and(inArray(relacionesLaborales.trabajadorId, trabajadorIds), vigenteEnLaFecha(fecha)));
    const asignados = await conceptosAsignados(filas.map(({ condicionId }) => condicionId));
    return new Map(
      filas.map(({ trabajadorId, condicionId, ...condicion }) => [
        trabajadorId,
        { ...condicion, conceptos: asignados.filter((a) => a.condicionId === condicionId) },
      ]),
    );
  }

  registradoDeVarios(trabajadorIds: string[], fecha: string, jornadaId: string) {
    return registradoDeVarios(trabajadorIds, fecha, jornadaId);
  }

  async nombres(trabajadorIds: string[]): Promise<Map<string, string>> {
    if (trabajadorIds.length === 0) return new Map();
    const filas = await transaccionEnCurso()
      .select({ id: trabajadores.id, nombre: terceros.nombreMostrar })
      .from(trabajadores)
      .innerJoin(terceros, eq(terceros.id, trabajadores.terceroId))
      .where(inArray(trabajadores.id, trabajadorIds));
    return new Map(filas.map(({ id, nombre }) => [id, nombre]));
  }

  async valorDelConcepto(conceptoId: string): Promise<string | null> {
    const [fila] = await transaccionEnCurso()
      .select({ valor: conceptos.valor })
      .from(conceptos)
      .where(eq(conceptos.id, conceptoId));
    return fila?.valor ?? null;
  }

  async conceptoJornal(): Promise<string> {
    const [fila] = await transaccionEnCurso()
      .select({ id: conceptos.id })
      .from(conceptos)
      .where(eq(conceptos.claveDeSistema, 'jornal'));
    if (!fila) throw new Error('Falta el concepto de sistema del jornal.');
    return fila.id;
  }

  sugeridas(consulta: ConsultaDeSugeridas): Promise<PersonaSugeridaDto[]> {
    return personasSugeridas(consulta);
  }

  jornadasAnteriores(cuadrillaId: string, antesDe: string) {
    return jornadasAnteriores(cuadrillaId, antesDe);
  }

  sinRelacionEnLaFecha(buscar: string, fecha: string) {
    return sinRelacionEnLaFecha(buscar, fecha);
  }
}
