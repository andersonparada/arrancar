import { and, asc, eq, gt, inArray, isNull, sql } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { terceros } from '../../../terceros/infraestructura/persistencia/terceros.tablas.js';
import type { LineaDeReciboDto, ReciboDto } from '../../aplicacion/dto/recibo.dto.js';
import type { ConsultasDeRecibos } from '../../aplicacion/puertos/puertos-de-recibos.js';
import type { TotalesDePlanilla } from '../../dominio/planilla.js';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import type { LineaParaElEvento } from '../../dominio/eventos-de-planilla.js';
import type { RelacionLiquidadaEnElEvento } from '../../../core/contratos/planilla.contratos.js';
import type { ComputoDeFiniquitoDto } from '../../aplicacion/dto/computo-de-finiquito.dto.js';
import { computoDto } from './computos-de-finiquito.mapeador.js';
import { computosDeFiniquito } from './computos-de-finiquito.tablas.js';
import { conceptos } from './conceptos.tablas.js';
import { costosDeRecibo } from './costos-de-recibo.tablas.js';
import { lineasDeRecibo } from './lineas-de-recibo.tablas.js';
import { recibos } from './recibos.tablas.js';
import { relacionesLaborales } from './relaciones-laborales.tablas.js';
import { trabajadores } from './trabajadores.tablas.js';

const COLUMNAS_DE_LA_LINEA_PARA_EL_EVENTO = {
  trabajadorId: recibos.trabajadorId,
  terceroId: trabajadores.terceroId,
  relacionId: recibos.relacionId,
  cotizaIgss: recibos.cotizaIgss,
  conceptoId: lineasDeRecibo.conceptoId,
  tipo: lineasDeRecibo.tipo,
  naturaleza: lineasDeRecibo.naturaleza,
  monto: lineasDeRecibo.monto,
  destino: costosDeRecibo.destino,
  localidadId: costosDeRecibo.localidadDeDestinoId,
  descuentoId: lineasDeRecibo.descuentoProgramadoId,
};

/** La clase y el beneficiario de los descuentos de una planilla, sin depender de lo que vea quien aprueba (RLS). */
interface DelDescuento {
  clase: string;
  beneficiario: string | null;
}

type FilaDeLinea = { linea: typeof lineasDeRecibo.$inferSelect; codigo: string };

function lineaDto({ linea, codigo }: FilaDeLinea): LineaDeReciboDto {
  return {
    id: linea.id,
    conceptoId: linea.conceptoId,
    codigo,
    tipo: linea.tipo,
    naturaleza: linea.naturaleza,
    cantidad: linea.cantidad,
    valor: linea.valor,
    base: linea.base,
    monto: linea.monto,
    origen: linea.origen,
    novedadId: linea.novedadId,
    descuentoProgramadoId: linea.descuentoProgramadoId,
    motivoDeAjuste: linea.motivoDeAjuste,
    pendienteNoDescontado: linea.pendienteNoDescontado,
    montoAjustado: linea.montoAjustado,
    semanaDesde: linea.semanaDesde,
    periodoDePrestacion: linea.periodoDePrestacion,
    repartoPorFuente: linea.repartoPorFuente,
  };
}

/** Lee los recibos con la seguridad por empresa, localidad y grupo (RLS): quien no ve un recibo no lo recibe. */
export class ConsultasDeRecibosDrizzle implements ConsultasDeRecibos {
  async listar(planillaId: string): Promise<ReciboDto[]> {
    const transaccion = transaccionEnCurso();
    const filas = await transaccion
      .select({ recibo: recibos, nombre: terceros.nombreMostrar })
      .from(recibos)
      .innerJoin(trabajadores, eq(trabajadores.id, recibos.trabajadorId))
      .innerJoin(terceros, eq(terceros.id, trabajadores.terceroId))
      .where(eq(recibos.planillaId, planillaId))
      .orderBy(asc(terceros.nombreMostrar), asc(recibos.numero));
    const lineas = await transaccion
      .select({ linea: lineasDeRecibo, codigo: conceptos.codigo })
      .from(lineasDeRecibo)
      .innerJoin(recibos, eq(recibos.id, lineasDeRecibo.reciboId))
      .innerJoin(conceptos, eq(conceptos.id, lineasDeRecibo.conceptoId))
      .where(eq(recibos.planillaId, planillaId))
      .orderBy(asc(conceptos.ordenEnRecibo), asc(lineasDeRecibo.creadoEn));
    return filas.map(({ recibo, nombre }) => ({
      ...datosDelRecibo(recibo),
      nombreDelTrabajador: nombre,
      lineas: lineas.filter(({ linea }) => linea.reciboId === recibo.id).map(lineaDto),
    }));
  }

  async lineasParaElEvento(planillaId: string): Promise<LineaParaElEvento[]> {
    const filas = await transaccionEnCurso()
      .select(COLUMNAS_DE_LA_LINEA_PARA_EL_EVENTO)
      .from(lineasDeRecibo)
      .innerJoin(recibos, eq(recibos.id, lineasDeRecibo.reciboId))
      .innerJoin(trabajadores, eq(trabajadores.id, recibos.trabajadorId))
      .innerJoin(costosDeRecibo, eq(costosDeRecibo.reciboId, recibos.id))
      .where(eq(recibos.planillaId, planillaId))
      .orderBy(asc(recibos.numero), asc(lineasDeRecibo.id));
    const descuentos = await this.descuentosDeLaPlanilla(planillaId);
    return filas.map((fila) => {
      const delDescuento = fila.descuentoId === null ? undefined : descuentos.get(fila.descuentoId);
      return {
        ...fila,
        monto: aCentavos(fila.monto),
        beneficiarioTerceroId: delDescuento?.beneficiario ?? null,
        claseDeDescuento: (delDescuento?.clase ?? null) as LineaParaElEvento['claseDeDescuento'],
      };
    });
  }

  private async descuentosDeLaPlanilla(planillaId: string): Promise<Map<string, DelDescuento>> {
    const { rows } = await transaccionEnCurso().execute<{
      descuento_id: string;
      clase: string;
      beneficiario_tercero_id: string | null;
    }>(sql`select * from planilla.descuentos_de_la_planilla(${planillaId}::uuid)`);
    return new Map(
      rows.map((fila) => [fila.descuento_id, { clase: fila.clase, beneficiario: fila.beneficiario_tercero_id }]),
    );
  }

  async embargosSinOrden(planillaId: string): Promise<{ trabajador: string; concepto: string }[]> {
    return transaccionEnCurso()
      .select({ trabajador: terceros.nombreMostrar, concepto: conceptos.codigo })
      .from(lineasDeRecibo)
      .innerJoin(recibos, eq(recibos.id, lineasDeRecibo.reciboId))
      .innerJoin(trabajadores, eq(trabajadores.id, recibos.trabajadorId))
      .innerJoin(terceros, eq(terceros.id, trabajadores.terceroId))
      .innerJoin(conceptos, eq(conceptos.id, lineasDeRecibo.conceptoId))
      .where(
        and(
          eq(recibos.planillaId, planillaId),
          inArray(lineasDeRecibo.naturaleza, ['embargo_judicial', 'embargo_alimentos']),
          isNull(lineasDeRecibo.descuentoProgramadoId),
          gt(lineasDeRecibo.monto, '0'),
        ),
      )
      .orderBy(asc(recibos.numero), asc(lineasDeRecibo.id));
  }

  async netosParaElEvento(planillaId: string): Promise<{ terceroId: string; netoCentavos: number }[]> {
    const filas = await transaccionEnCurso()
      .select({ terceroId: trabajadores.terceroId, neto: recibos.neto })
      .from(recibos)
      .innerJoin(trabajadores, eq(trabajadores.id, recibos.trabajadorId))
      .where(eq(recibos.planillaId, planillaId));
    return filas.map(({ terceroId, neto }) => ({ terceroId, netoCentavos: aCentavos(neto) }));
  }

  async relacionesLiquidadas(planillaId: string): Promise<RelacionLiquidadaEnElEvento[]> {
    const filas = await transaccionEnCurso()
      .select({
        trabajadorId: recibos.trabajadorId,
        relacionId: recibos.relacionId,
        causaDeFin: relacionesLaborales.causaDeFin,
        tipoDeContrato: relacionesLaborales.tipoDeContrato,
      })
      .from(recibos)
      .innerJoin(relacionesLaborales, eq(relacionesLaborales.id, recibos.relacionId))
      .where(and(eq(recibos.planillaId, planillaId), eq(recibos.tipoDePlanilla, 'finiquito')));
    return filas.map((fila) => ({ ...fila, causaDeFin: fila.causaDeFin ?? 'otra' }));
  }

  async computosDeFiniquito(planillaId: string): Promise<ComputoDeFiniquitoDto[]> {
    const filas = await transaccionEnCurso()
      .select({ computo: computosDeFiniquito })
      .from(computosDeFiniquito)
      .innerJoin(recibos, eq(recibos.id, computosDeFiniquito.reciboId))
      .where(eq(recibos.planillaId, planillaId))
      .orderBy(asc(recibos.numero), asc(computosDeFiniquito.prestacion), asc(computosDeFiniquito.periodoDePrestacion));
    return filas.map(({ computo }) => computoDto(computo));
  }

  async totales(planillaId: string): Promise<TotalesDePlanilla> {
    const [fila] = await transaccionEnCurso()
      .select({
        devengado: sql<string>`coalesce(sum(${recibos.devengado}), 0)::numeric(14,2)::text`,
        descuentos: sql<string>`coalesce(sum(${recibos.descuentos}), 0)::numeric(14,2)::text`,
        neto: sql<string>`coalesce(sum(${recibos.neto}), 0)::numeric(14,2)::text`,
        aportes: sql<string>`coalesce(sum(${recibos.aportes}), 0)::numeric(14,2)::text`,
        provisiones: sql<string>`coalesce(sum(${recibos.provisiones}), 0)::numeric(14,2)::text`,
      })
      .from(recibos)
      .where(eq(recibos.planillaId, planillaId));
    if (fila === undefined) throw new Error('La suma de los recibos siempre devuelve una fila.');
    return {
      totalDevengado: fila.devengado,
      totalDescuentos: fila.descuentos,
      totalNeto: fila.neto,
      totalAportes: fila.aportes,
      totalProvisiones: fila.provisiones,
    };
  }
}

/** Lo que el recibo informa: la fila sin la empresa, el fin del período (ya lo dice la planilla), la vigencia ni las marcas. */
function datosDelRecibo(recibo: typeof recibos.$inferSelect): Omit<ReciboDto, 'nombreDelTrabajador' | 'lineas'> {
  const { empresaId, planillaId, departamentoId, periodoHasta, tipoDePlanilla, vigente, ...datos } = recibo;
  const { creadoEn, actualizadoEn, creadoPor, actualizadoPor, ...informados } = datos;
  return informados;
}
