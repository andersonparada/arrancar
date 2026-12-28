import { and, eq, inArray, sql } from 'drizzle-orm';
import { pagos } from './pagos.tablas.js';
import { planillasQuePagaron } from './planillas-que-pagaron.drizzle.js';
import { pagosDeRecibos } from './pagos-de-recibos.tablas.js';
import { esEmbargo } from '../../dominio/datos-de-descuento.js';
import { descuentosProgramados } from './descuentos-programados.tablas.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { leerGoces } from './consultas-de-goces.drizzle.js';
import type {
  DetalleDeNovedad,
  GoceDeLaLinea,
  LineaImprimible,
  ReciboImprimible,
} from '../../aplicacion/dto/impresion.dto.js';
import type { ReciboDto } from '../../aplicacion/dto/recibo.dto.js';
import type { ConsultasParaImprimir } from '../../aplicacion/puertos/puertos-de-impresion.js';
import type { ConsultasDeRecibos } from '../../aplicacion/puertos/puertos-de-recibos.js';
import { conceptos } from './conceptos.tablas.js';
import { condiciones } from './condiciones.tablas.js';
import { trabajadores } from './trabajadores.tablas.js';
import { terceros } from '../../../terceros/infraestructura/persistencia/terceros.tablas.js';

interface DatosDelConcepto {
  nombre: string;
  imprimir: boolean;
  orden: number;
}

interface DatosDeLaCondicion {
  puesto: string;
  horasSemanales: string | null;
}

/** El día en que se entregó cada recibo, según su pago vigente. */
async function entregasDe(reciboIds: string[]): Promise<Map<string, string>> {
  const filas = await transaccionEnCurso()
    // El día real: con el de los libros parecería que se pagó tarde.
    .select({
      reciboId: pagosDeRecibos.reciboId,
      fecha: sql<string>`coalesce(${pagos.fechaDeEntrega}, ${pagos.fecha})::text`,
    })
    .from(pagosDeRecibos)
    .innerJoin(pagos, eq(pagos.id, pagosDeRecibos.pagoId))
    .where(and(inArray(pagosDeRecibos.reciboId, reciboIds), eq(pagosDeRecibos.vigente, true)));
  return new Map(filas.map((f) => [f.reciboId, f.fecha]));
}

const sinRepetir = (ids: string[]): string[] => [...new Set(ids)];

/** Los goces de las personas con una línea de vacaciones, por novedad. */
async function gocesDe(recibos: ReciboDto[]): Promise<Map<string, GoceDeLaLinea>> {
  const conGoce = recibos.filter((r) => r.lineas.some((linea) => linea.naturaleza === 'vacaciones_gozadas'));
  const filas = await leerGoces(sinRepetir(conGoce.map((r) => r.trabajadorId)));
  return new Map(
    filas.map((fila) => [
      String(fila['novedad_id']),
      {
        primerDia: String(fila['primer_dia']),
        ultimoDia: String(fila['ultimo_dia']),
        diasHabiles: String(fila['dias_habiles']),
      },
    ]),
  );
}

/** Lo que los recibos aún no dicen: el código del trabajador, el nombre de su puesto y el nombre de cada concepto. */
export class ConsultasParaImprimirDrizzle implements ConsultasParaImprimir {
  constructor(private readonly recibosDeLaPlanilla: Pick<ConsultasDeRecibos, 'listar'>) {}

  readonly planillasQuePagaron = planillasQuePagaron;

  async recibos(planillaId: string): Promise<ReciboImprimible[]> {
    const lista = await this.recibosDeLaPlanilla.listar(planillaId);
    if (lista.length === 0) return [];
    const idsDeDescuentos = sinRepetir(lista.flatMap((recibo) => recibo.lineas.flatMap(descuentoDeLaLinea)));
    const codigos = await this.codigosDeTrabajadores(sinRepetir(lista.map((recibo) => recibo.trabajadorId)));
    const puestos = await this.puestosDeCondiciones(sinRepetir(lista.map((recibo) => recibo.condicionId)));
    const idsDeConceptos = lista.flatMap((recibo) => recibo.lineas.map((linea) => linea.conceptoId));
    const datosDeConceptos = await this.datosDeConceptos(sinRepetir(idsDeConceptos));
    const expedientes = await this.expedientesDeEmbargos(idsDeDescuentos);
    const deTerceros = await this.nombresDeTerceros(idsDeDescuentos);
    const entregas = await entregasDe(lista.map((recibo) => recibo.id));
    const goces = await gocesDe(lista);
    return lista.map((recibo) => ({
      ...recibo,
      pagadoEl: entregas.get(recibo.id) ?? null,
      codigoDelTrabajador: codigos.get(recibo.trabajadorId) ?? '',
      nombreDelPuesto: puestos.get(recibo.condicionId)?.puesto ?? '',
      horasSemanales: puestos.get(recibo.condicionId)?.horasSemanales ?? null,
      lineas: recibo.lineas.map((linea) =>
        lineaImprimible(linea, { datosDeConceptos, expedientes, deTerceros, goces }),
      ),
    }));
  }

  /** Con una función de la base: el día puede ser de una finca que quien imprime el recibo no ve. */
  async detalleDeNovedades(novedadIds: string[]): Promise<DetalleDeNovedad[]> {
    if (novedadIds.length === 0) return [];
    const { rows } = await transaccionEnCurso().execute<Record<string, unknown>>(sql`
      select d.novedad_id as "novedadId", d.fecha::text as fecha, d.clase, d.labores,
             coalesce(n.unidad_producida, d.unidad) as unidad, n.producido::text as producido, d.causa,
             d.parte::text as parte, d.pagada_aparte as "pagadaAparte",
             d.horas_del_dia_corto::text as "horasDelDiaCorto"
        from planilla.detalle_de_las_novedades(${sql.param(novedadIds)}::uuid[]) d
        left join planilla.novedades n on n.id = d.novedad_id`);
    return rows as unknown as DetalleDeNovedad[];
  }

  /** El nombre del tercero con quien se tiene el préstamo o el descuento voluntario de cada descuento citado. */
  private async nombresDeTerceros(ids: string[]): Promise<Map<string, string>> {
    if (ids.length === 0) return new Map();
    const filas = await transaccionEnCurso()
      .select({ id: descuentosProgramados.id, nombre: terceros.nombreMostrar })
      .from(descuentosProgramados)
      .innerJoin(terceros, eq(terceros.id, descuentosProgramados.beneficiarioTerceroId))
      .where(inArray(descuentosProgramados.id, ids));
    return new Map(filas.map((fila) => [fila.id, fila.nombre]));
  }

  /** El juzgado y el expediente de cada orden de embargo citada por las líneas, listos para la constancia. */
  private async expedientesDeEmbargos(ids: string[]): Promise<Map<string, string>> {
    if (ids.length === 0) return new Map();
    const filas = await transaccionEnCurso()
      .select({
        id: descuentosProgramados.id,
        clase: descuentosProgramados.clase,
        juzgado: descuentosProgramados.juzgado,
        expediente: descuentosProgramados.expediente,
      })
      .from(descuentosProgramados)
      .where(inArray(descuentosProgramados.id, ids));
    return new Map(
      filas
        .filter((fila) => esEmbargo(fila.clase))
        .map((fila) => [
          fila.id,
          [fila.juzgado, fila.expediente && `expediente ${fila.expediente}`].filter(Boolean).join(', '),
        ]),
    );
  }

  private async codigosDeTrabajadores(ids: string[]): Promise<Map<string, string>> {
    const filas = await transaccionEnCurso()
      .select({ id: trabajadores.id, codigo: trabajadores.codigo })
      .from(trabajadores)
      .where(inArray(trabajadores.id, ids));
    return new Map(filas.map((fila) => [fila.id, fila.codigo]));
  }

  private async puestosDeCondiciones(ids: string[]): Promise<Map<string, DatosDeLaCondicion>> {
    const filas = await transaccionEnCurso()
      .select({
        id: condiciones.id,
        puesto: condiciones.nombreDelPuesto,
        jornada: condiciones.jornada,
        horas: condiciones.horasSemanales,
      })
      .from(condiciones)
      .where(inArray(condiciones.id, ids));
    return new Map(
      filas.map(({ id, puesto, jornada, horas }) => [
        id,
        { puesto, horasSemanales: jornada === 'parcial' ? horas : null },
      ]),
    );
  }

  private async datosDeConceptos(ids: string[]): Promise<Map<string, DatosDelConcepto>> {
    if (ids.length === 0) return new Map();
    const filas = await transaccionEnCurso()
      .select({
        id: conceptos.id,
        nombre: conceptos.nombre,
        nombreEnRecibo: conceptos.nombreEnRecibo,
        imprimir: conceptos.imprimir,
        orden: conceptos.ordenEnRecibo,
      })
      .from(conceptos)
      .where(inArray(conceptos.id, ids));
    return new Map(
      filas.map((fila) => [
        fila.id,
        { nombre: fila.nombreEnRecibo ?? fila.nombre, imprimir: fila.imprimir, orden: fila.orden },
      ]),
    );
  }
}

const descuentoDeLaLinea = (linea: ReciboDto['lineas'][number]): string[] =>
  linea.descuentoProgramadoId === null ? [] : [linea.descuentoProgramadoId];

function lineaImprimible(
  linea: ReciboDto['lineas'][number],
  datos: {
    datosDeConceptos: Map<string, DatosDelConcepto>;
    expedientes: Map<string, string>;
    deTerceros: Map<string, string>;
    goces: Map<string, GoceDeLaLinea>;
  },
): LineaImprimible {
  const concepto = datos.datosDeConceptos.get(linea.conceptoId);
  return {
    ...linea,
    nombreDelConcepto: concepto?.nombre ?? linea.codigo,
    imprimir: concepto?.imprimir ?? true,
    ordenEnRecibo: concepto?.orden ?? 0,
    expedienteDelEmbargo: expedienteDe(linea, datos.expedientes),
    nombreDelTercero: valorDelDescuento(linea, datos.deTerceros),
    ...goceDeLaLinea(linea, datos.goces),
  };
}

/** El goce que paga una línea de vacaciones; nada en las demás. */
const goceDeLaLinea = (linea: ReciboDto['lineas'][number], goces: Map<string, GoceDeLaLinea>) =>
  linea.naturaleza === 'vacaciones_gozadas' ? { goce: goces.get(linea.novedadId ?? '') ?? null } : {};

/** Lo que dice un mapa por descuento de la línea; `null` si la línea no es de un descuento o el mapa no lo tiene. */
const valorDelDescuento = (linea: ReciboDto['lineas'][number], mapa: Map<string, string>): string | null =>
  linea.descuentoProgramadoId === null ? null : (mapa.get(linea.descuentoProgramadoId) ?? null);

/** El juzgado y el expediente de la orden de la línea; `null` si no es de un embargo o la orden no los tiene. */
function expedienteDe(linea: ReciboDto['lineas'][number], expedientes: Map<string, string>): string | null {
  return valorDelDescuento(linea, expedientes) || null;
}
