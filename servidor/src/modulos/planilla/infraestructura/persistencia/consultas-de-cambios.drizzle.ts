import { and, eq, gt, inArray, ne, sql, type SQL } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { usuarios } from '../../../core/identidad/infraestructura/persistencia/usuarios.tablas.js';
import { terceros } from '../../../terceros/infraestructura/persistencia/terceros.tablas.js';
import type { CambioDeLaFicha } from '../../aplicacion/dto/recibo.dto.js';
import type { ConsultasDeCambios } from '../../aplicacion/puertos/puertos-de-recibos.js';
import type { PapelDeInterviniente } from '../../dominio/datos-de-planilla.js';
import { condiciones } from './condiciones.tablas.js';
import { lineasDeRecibo } from './lineas-de-recibo.tablas.js';
import { novedades } from './novedades.tablas.js';
import { planillas } from './planillas.tablas.js';
import { recibos } from './recibos.tablas.js';
import { relacionesLaborales } from './relaciones-laborales.tablas.js';
import { trabajadores } from './trabajadores.tablas.js';

/** Lo que cada consulta devuelve para armar un cambio de la ficha. */
interface FilaDeCambio {
  trabajadorId: string;
  nombre: string;
  localidadId: string | null;
  usuarioId: string | null;
  en: Date | null;
  referenciaId: string | null;
}

const alFinalDeLaFicha =
  (papel: PapelDeInterviniente) =>
  (fila: FilaDeCambio): CambioDeLaFicha[] =>
    fila.usuarioId === null
      ? []
      : [
          {
            papel,
            trabajadorId: fila.trabajadorId,
            nombreDelTrabajador: fila.nombre,
            localidadId: fila.localidadId,
            usuarioId: fila.usuarioId,
            nombreDelUsuario: '',
            en: (fila.en ?? new Date(0)).toISOString(),
            referenciaId: fila.referenciaId,
          },
        ];

/** Las columnas que todas las consultas comparten: la persona, su localidad y el nombre. */
const persona = {
  trabajadorId: trabajadores.id,
  nombre: terceros.nombreMostrar,
  localidadId: trabajadores.localidadId,
};

const despuesDe = (columna: Parameters<typeof gt>[0], desde: string | null): SQL | undefined =>
  desde === null ? undefined : gt(columna, new Date(desde));

/** Lee los cambios que cuentan para quien aprueba, con la seguridad por empresa, localidad y grupo (RLS). */
export class ConsultasDeCambiosDrizzle implements ConsultasDeCambios {
  async desdeLaUltimaAprobada(
    planilla: { planillaId: string; grupoDePagoId: string },
    trabajadorIds: string[],
  ): Promise<{ desde: string | null; cambios: CambioDeLaFicha[] }> {
    const desde = await this.cuandoSeAprobo(planilla);
    const cambios = [
      ...(trabajadorIds.length === 0 ? [] : await this.delTrabajador(trabajadorIds, desde)),
      ...(await this.delaPlanilla(planilla.planillaId)),
    ];
    return { desde, cambios: await this.conNombres(cambios) };
  }

  /** Cuándo se aprobó la última planilla del grupo (ordinaria o complementaria), sin contar esta. */
  private async cuandoSeAprobo({ planillaId, grupoDePagoId }: { planillaId: string; grupoDePagoId: string }) {
    const [fila] = await transaccionEnCurso()
      .select({ en: sql<Date | null>`max(${planillas.aprobadaEn})` })
      .from(planillas)
      .where(
        and(
          eq(planillas.grupoDePagoId, grupoDePagoId),
          ne(planillas.id, planillaId),
          inArray(planillas.estado, ['aprobada', 'pagada']),
        ),
      );
    return fila?.en ? new Date(fila.en).toISOString() : null;
  }

  /** Altas, cambios de cuenta y cambios de condición de las personas, desde la fecha. */
  private async delTrabajador(ids: string[], desde: string | null): Promise<CambioDeLaFicha[]> {
    return [
      ...(await this.altas(ids, desde)).flatMap(alFinalDeLaFicha('alta_de_trabajador')),
      ...(await this.cuentas(ids, desde)).flatMap(alFinalDeLaFicha('cambio_de_cuenta')),
      ...(await this.salarios(ids, desde)).flatMap(alFinalDeLaFicha('cambio_de_salario')),
    ];
  }

  private altas(ids: string[], desde: string | null) {
    return transaccionEnCurso()
      .select({
        ...persona,
        usuarioId: trabajadores.creadoPor,
        en: trabajadores.creadoEn,
        referenciaId: sql<null>`null`,
      })
      .from(trabajadores)
      .innerJoin(terceros, eq(terceros.id, trabajadores.terceroId))
      .where(and(inArray(trabajadores.id, ids), despuesDe(trabajadores.creadoEn, desde)));
  }

  private cuentas(ids: string[], desde: string | null) {
    return transaccionEnCurso()
      .select({
        ...persona,
        usuarioId: trabajadores.cuentaCambiadaPor,
        en: trabajadores.cuentaCambiadaEn,
        referenciaId: sql<null>`null`,
      })
      .from(trabajadores)
      .innerJoin(terceros, eq(terceros.id, trabajadores.terceroId))
      .where(and(inArray(trabajadores.id, ids), despuesDe(trabajadores.cuentaCambiadaEn, desde)));
  }

  private salarios(ids: string[], desde: string | null) {
    return transaccionEnCurso()
      .select({
        ...persona,
        usuarioId: condiciones.actualizadoPor,
        en: condiciones.actualizadoEn,
        referenciaId: condiciones.id,
      })
      .from(condiciones)
      .innerJoin(relacionesLaborales, eq(relacionesLaborales.id, condiciones.relacionId))
      .innerJoin(trabajadores, eq(trabajadores.id, relacionesLaborales.trabajadorId))
      .innerJoin(terceros, eq(terceros.id, trabajadores.terceroId))
      .where(and(inArray(trabajadores.id, ids), despuesDe(condiciones.actualizadoEn, desde)));
  }

  /** Las novedades de monto que esta planilla tomó y los ajustes que se hicieron a sus líneas. */
  private async delaPlanilla(planillaId: string): Promise<CambioDeLaFicha[]> {
    const montos = await transaccionEnCurso()
      .select({ ...persona, usuarioId: novedades.creadoPor, en: novedades.creadoEn, referenciaId: novedades.id })
      .from(novedades)
      .innerJoin(trabajadores, eq(trabajadores.id, novedades.trabajadorId))
      .innerJoin(terceros, eq(terceros.id, trabajadores.terceroId))
      .where(and(eq(novedades.planillaId, planillaId), eq(novedades.clase, 'monto')));
    const ajustes = await transaccionEnCurso()
      .select({
        ...persona,
        usuarioId: lineasDeRecibo.creadoPor,
        en: lineasDeRecibo.creadoEn,
        referenciaId: recibos.id,
      })
      .from(lineasDeRecibo)
      .innerJoin(recibos, eq(recibos.id, lineasDeRecibo.reciboId))
      .innerJoin(trabajadores, eq(trabajadores.id, recibos.trabajadorId))
      .innerJoin(terceros, eq(terceros.id, trabajadores.terceroId))
      .where(and(eq(recibos.planillaId, planillaId), eq(lineasDeRecibo.origen, 'ajuste_manual')));
    return [...montos.flatMap(alFinalDeLaFicha('novedad_de_monto')), ...ajustes.flatMap(alFinalDeLaFicha('ajuste'))];
  }

  private async conNombres(cambios: CambioDeLaFicha[]): Promise<CambioDeLaFicha[]> {
    const ids = [...new Set(cambios.map(({ usuarioId }) => usuarioId))];
    if (ids.length === 0) return [];
    const filas = await transaccionEnCurso()
      .select({ id: usuarios.id, nombres: usuarios.nombres, apellidos: usuarios.apellidos })
      .from(usuarios)
      .where(inArray(usuarios.id, ids));
    const nombres = new Map(filas.map((u) => [u.id, `${u.nombres} ${u.apellidos}`.trim()]));
    return cambios.map((cambio) => ({ ...cambio, nombreDelUsuario: nombres.get(cambio.usuarioId) ?? '' }));
  }
}
