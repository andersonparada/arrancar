import { and, asc, eq, inArray, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { usuarios } from '../../../core/identidad/infraestructura/persistencia/usuarios.tablas.js';
import { terceros } from '../../../terceros/infraestructura/persistencia/terceros.tablas.js';
import type * as puertos from '../../aplicacion/puertos/puertos-de-dias.js';
import * as semana from './semana-del-dia.drizzle.js';
import { CONCEPTO_EN_DESCANSO } from '../../dominio/reglas-de-novedad.js';
import { conceptos } from './conceptos.tablas.js';
import { condicionesDelDia } from './condiciones-del-dia.drizzle.js';
import { diasDeCuadrilla } from './dias-de-cuadrilla.tablas.js';
import { tomarFormas } from './formas-del-dia.drizzle.js';
import { jornadasDeCuadrilla } from './jornadas-de-cuadrilla.tablas.js';
import { novedades } from './novedades.tablas.js';
import { trabajadores } from './trabajadores.tablas.js';

interface FilaRegistrada extends Record<string, unknown> {
  trabajador_id: string;
  dias: string;
  horas_extra: string;
}

export class ConsultasDeDiasDrizzle implements puertos.ConsultasDeDias {
  async anotado(cuadrillaId: string, localidadId: string, fecha: string): Promise<puertos.DiaAnotado | null> {
    const d = diasDeCuadrilla;
    const [fila] = await transaccionEnCurso()
      .select({ id: d.id, anotadoEn: d.creadoEn, nombres: usuarios.nombres, apellidos: usuarios.apellidos })
      .from(d)
      .leftJoin(usuarios, eq(usuarios.id, d.creadoPor))
      .where(
        and(
          eq(d.cuadrillaId, cuadrillaId),
          eq(d.localidadId, localidadId),
          eq(d.fecha, fecha),
          eq(d.estado, 'vigente'),
        ),
      );
    if (!fila) return null;
    const quien = fila.nombres === null ? null : `${fila.nombres} ${fila.apellidos ?? ''}`.trim();
    return { id: fila.id, anotadoEn: fila.anotadoEn, quien };
  }

  async hayJornada(cuadrillaId: string, localidadId: string, fecha: string): Promise<boolean> {
    const j = jornadasDeCuadrilla;
    const filas = await transaccionEnCurso()
      .select({ id: j.id })
      .from(j)
      .where(
        and(
          eq(j.cuadrillaId, cuadrillaId),
          eq(j.localidadId, localidadId),
          eq(j.fecha, fecha),
          eq(j.estado, 'vigente'),
        ),
      )
      .limit(1);
    return filas.length > 0;
  }

  condiciones(trabajadorIds: string[], fecha: string) {
    return condicionesDelDia(trabajadorIds, fecha);
  }

  async nombres(trabajadorIds: string[]): Promise<Map<string, { nombre: string; codigo: string }>> {
    if (trabajadorIds.length === 0) return new Map();
    const filas = await transaccionEnCurso()
      .select({ id: trabajadores.id, nombre: terceros.nombreMostrar, codigo: trabajadores.codigo })
      .from(trabajadores)
      .innerJoin(terceros, eq(terceros.id, trabajadores.terceroId))
      .where(inArray(trabajadores.id, trabajadorIds));
    return new Map(filas.map(({ id, nombre, codigo }) => [id, { nombre, codigo: String(codigo) }]));
  }

  tomarFormas(formaIds: string[]) {
    return tomarFormas(formaIds);
  }

  async conceptosDelDia(): Promise<{ jornal: string; horasExtra: string; enDescanso: string }> {
    const filas = await transaccionEnCurso()
      .select({ id: conceptos.id, clave: conceptos.claveDeSistema })
      .from(conceptos)
      .where(inArray(conceptos.claveDeSistema, ['jornal', 'horas_extra', CONCEPTO_EN_DESCANSO]))
      .orderBy(asc(conceptos.claveDeSistema));
    const de = (clave: string) => {
      const fila = filas.find((f) => f.clave === clave);
      if (!fila) throw new Error(`Falta el concepto de sistema «${clave}».`);
      return fila.id;
    };
    return { jornal: de('jornal'), horasExtra: de('horas_extra'), enDescanso: de(CONCEPTO_EN_DESCANSO) };
  }

  async registrado(
    trabajadorIds: string[],
    fecha: string,
    sinDia?: string,
  ): Promise<Map<string, puertos.RegistradoEnElDia>> {
    if (trabajadorIds.length === 0) return new Map();
    const resultado = await transaccionEnCurso().execute<FilaRegistrada>(sql`
      select trabajador_id, (dias * 10000)::int::text as dias, ((horas_extra + horas_en_descanso) * 100)::int::text as horas_extra
        from planilla.registrado_en_la_fecha(${sql.param(trabajadorIds)}::uuid[], ${fecha}::date, null, ${sinDia ?? null}::uuid)`);
    return new Map(
      resultado.rows.map((f) => [f.trabajador_id, { dias: Number(f.dias), horasExtra: Number(f.horas_extra) }]),
    );
  }

  conFiniquitoAprobado(trabajadorIds: string[], fecha: string): Promise<Set<string>> {
    return semana.conFiniquitoAprobado(trabajadorIds, fecha);
  }

  conAusencia(trabajadorIds: string[], fecha: string): Promise<Set<string>> {
    return semana.conAusencia(trabajadorIds, fecha);
  }

  diasTrabajados(trabajadorIds: string[], desde: string, hasta: string): Promise<Map<string, number>> {
    return semana.diasTrabajados(trabajadorIds, desde, hasta);
  }

  jornadasOrdinarias(trabajadorIds: string[], desde: string, hasta: string): Promise<Map<string, number>> {
    return semana.jornadasOrdinarias(trabajadorIds, desde, hasta);
  }

  sabadosAnteriores(cuadrillaId: string, fecha: string, cuantos: number): Promise<boolean[]> {
    return semana.sabadosAnteriores(cuadrillaId, fecha, cuantos);
  }

  asuetosDeLaEmpresa(localidadIds: string[]): Promise<puertos.AsuetoDeLaEmpresa[]> {
    return semana.asuetosDeLaEmpresa(localidadIds);
  }

  async unidadesAMano(trabajadorIds: string[], fecha: string): Promise<Map<string, string>> {
    if (trabajadorIds.length === 0) return new Map();
    const n = novedades;
    const filas = await transaccionEnCurso()
      .select({ id: n.trabajadorId, cantidad: sql<string>`sum(${n.cantidad})::text` })
      .from(n)
      .where(
        and(
          inArray(n.trabajadorId, trabajadorIds),
          eq(n.fecha, fecha),
          eq(n.estado, 'vigente'),
          eq(n.clase, 'unidades'),
          eq(n.origen, 'manual'),
        ),
      )
      .groupBy(n.trabajadorId);
    return new Map(filas.map(({ id, cantidad }) => [id, cantidad]));
  }
}
