/**
 * Lo retenido para terceros, leído de las líneas de los recibos y no de las órdenes vigentes. Es uno de los pocos lectores de
 * la medición de los embargos: la usa para medir otra vez al pagar y no la entrega (§43.16 D).
 */
import { sql, type SQL } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { PlanillaParaLeer } from '../../aplicacion/puertos/puertos-de-calculo.js';
import type {
  LectorDeRetenciones,
  PagoSinComprobante,
  RetencionesLeidas,
} from '../../aplicacion/puertos/puertos-de-retenciones.js';
import type { ReciboMedido } from '../../dominio/calculo/disputa-al-pagar.js';
import type { DatosDeLaMedicion, OrdenParaMedir } from '../../dominio/calculo/orden-para-medir.js';
import { esEmbargo } from '../../dominio/datos-de-descuento.js';
import type { LineaRetenida, RetencionesDeUnaPersona } from '../../dominio/embargos/retencion.js';
import { ordenesDeLasRetenciones } from './ordenes-de-las-retenciones.drizzle.js';
import { ordenesParaMedir } from './ordenes-para-medir.drizzle.js';
import { reasignacionesPorPagar } from './reasignaciones-por-pagar.drizzle.js';
import { consultaDeLineasRetenidas, type FilaRetenida } from './lineas-retenidas.consulta.js';

export const lista = (ids: readonly string[]): SQL =>
  sql`array[${sql.join(
    ids.map((id) => sql`${id}::uuid`),
    sql`, `,
  )}]::uuid[]`;

async function filas<Fila extends Record<string, unknown>>(consulta: SQL): Promise<Fila[]> {
  return (await transaccionEnCurso().execute<Fila>(consulta)).rows as Fila[];
}

function liberacionDe({ id, monto, pendiente, propia, nombradas, traslado }: FilaRetenida['liberaciones'][number]) {
  const falta = aCentavos(pendiente);
  const porPagar = falta > 0 ? { autorizacionId: id, monto: falta, propia } : undefined;
  return { monto: aCentavos(monto), nombradas, porPagar, ...(traslado ? { reasignacionId: id } : {}) };
}

/** Lo pagado y lo liberado de la línea. */
function loSalidoDe(fila: FilaRetenida) {
  const liberaciones = fila.liberaciones.map(liberacionDe);
  return {
    pagadoLibre: aCentavos(fila.pagado_libre),
    pagadoLiberado: aCentavos(fila.pagado_liberado),
    reasignado: aCentavos(fila.reasignado),
    liberable: liberaciones.reduce((suma, { porPagar }) => suma + (porPagar?.monto ?? 0), 0),
    liberaciones,
  };
}

function lineaDe(fila: FilaRetenida): LineaRetenida {
  const piso = aCentavos(fila.piso);
  const enDisputaAlCalcular = fila.monto_en_disputa ?? (fila.hubo_otro ? fila.monto : '0');
  return {
    lineaId: fila.id,
    descuentoId: fila.descuento_id,
    clase: fila.clase,
    trabajadorId: fila.trabajador_id,
    reciboId: fila.recibo_id,
    planillaId: fila.planilla_id,
    periodoDesde: fila.periodo_desde,
    periodoHasta: fila.periodo_hasta,
    fechaDeDevengo: fila.fecha_de_devengo,
    monto: aCentavos(fila.monto),
    piso,
    huboOtro: fila.hubo_otro,
    trasElCese: fila.tras_el_cese,
    ...lasDevolucionesDe(fila),
    aclarada: esEmbargo(fila.clase) && !fila.tras_el_cese && piso === 0 && aCentavos(enDisputaAlCalcular) > 0,
    ...loSalidoDe(fila),
    coincidencias: fila.coincidencias,
  };
}

function lasDevolucionesDe(fila: FilaRetenida) {
  return {
    devuelto: aCentavos(fila.devuelto),
    cobrado: fila.cobrado,
    repartoPorFuente: fila.reparto && { indemnizacion: aCentavos(String(fila.reparto.indemnizacion ?? '0')) },
    reasignadoHacia: fila.reasignado_hacia.map(({ descuentoId, monto }) => ({ descuentoId, monto: aCentavos(monto) })),
  };
}

/** Sin medición, o con una versión desconocida, no se guarda nada: manda el piso. */
const reciboMedido = (fila: FilaRetenida): ReciboMedido | null => {
  const datos = fila.medicion as DatosDeLaMedicion | null;
  if (datos?.version !== 1) return null;
  const periodo = { desde: fila.periodo_desde, hasta: fila.periodo_hasta };
  return { datos, periodo, enLaLiquidacion: fila.tipo_de_planilla === 'finiquito' };
};

/** Las órdenes de hoy vistas desde la planilla de cada recibo con un embargo por pagar. */
async function paraMedirPorRecibo(leidas: readonly FilaRetenida[]): Promise<Map<string, OrdenParaMedir[]>> {
  const embargos = leidas.filter(({ clase }) => esEmbargo(clase));
  const resultado = new Map<string, OrdenParaMedir[]>();
  for (const planillaId of new Set(embargos.map(({ planilla_id }) => planilla_id))) {
    const suyas = embargos.filter((fila) => fila.planilla_id === planillaId);
    const { planilla_id, grupo_de_la_planilla, tipo_de_planilla, desde, hasta } = suyas[0]!;
    const planilla = { planillaId: planilla_id, grupoDePagoId: grupo_de_la_planilla, desde, hasta };
    // La medición no mira el tipo de planilla: solo su período.
    const tipo = tipo_de_planilla as PlanillaParaLeer['tipo'];
    const ordenes = await ordenesParaMedir({ ...planilla, tipo }, [
      ...new Set(suyas.map(({ trabajador_id }) => trabajador_id)),
    ]);
    for (const fila of suyas) resultado.set(fila.recibo_id, ordenes.get(fila.trabajador_id) ?? []);
  }
  return resultado;
}

async function devueltoDe(descuentoIds: string[]): Promise<Map<string, number>> {
  const sumas = await filas<{ id: string; monto: string }>(sql`
    select descuento_id as id, sum(monto)::text as monto from planilla.abonos_y_reintegros
     where tipo = 'reintegro' and estado in ('vigente', 'por_pagar') and descuento_id = any(${lista(descuentoIds)})
     group by descuento_id`);
  return new Map(sumas.map(({ id, monto }) => [id, aCentavos(monto)]));
}

async function lineasPorBeneficiario(leidas: readonly FilaRetenida[]): Promise<Map<string, number>> {
  const ids = [...new Set(leidas.flatMap(({ beneficiario_id }) => beneficiario_id ?? []))];
  if (ids.length === 0) return new Map();
  const cuentas = await filas<{ id: string; lineas: string }>(sql`
    select id, planilla.lineas_de_la_retencion(id, null)::text as lineas from unnest(${lista(ids)}) as b(id)`);
  return new Map(cuentas.map(({ id, lineas }) => [id, Number(lineas)]));
}

const presentacionDe = (fila: FilaRetenida) => ({
  trabajadorNombre: fila.trabajador_nombre,
  beneficiarioId: fila.beneficiario_id,
  beneficiarioNombre: fila.beneficiario_nombre,
  referencia: fila.referencia,
  localidadId: fila.localidad_id,
  grupoDePagoId: fila.grupo_de_pago_id,
  cobrado: fila.cobrado,
  alimentosSinCaber: fila.alimentos_sin_caber,
  aprobadaEl: fila.aprobada_el,
  noCupo: fila.no_cupo,
  informada: fila.informada,
  reasignadoA: fila.reasignado_a,
  puedePasarse: fila.puede_pasarse,
});

async function personasDe(leidas: readonly FilaRetenida[]): Promise<RetencionesDeUnaPersona[]> {
  if (leidas.length === 0) return [];
  const paraMedir = await paraMedirPorRecibo(leidas);
  const deLasOrdenes = [...paraMedir.values()].flat().map(({ descuento }) => descuento.id);
  const ids = [...new Set([...leidas.map(({ descuento_id }) => descuento_id), ...deLasOrdenes])];
  const ordenes = await ordenesDeLasRetenciones(ids);
  const devuelto = await devueltoDe(ids);
  const recibos = new Map(
    leidas.flatMap((fila) => {
      const medido = reciboMedido(fila);
      return medido ? [[fila.recibo_id, medido] as const] : [];
    }),
  );
  return [...new Set(leidas.map(({ trabajador_id }) => trabajador_id))].map((trabajadorId) => {
    const suyas = leidas.filter((fila) => fila.trabajador_id === trabajadorId);
    const propias = new Set(suyas.map(({ descuento_id }) => descuento_id));
    for (const { recibo_id } of suyas) paraMedir.get(recibo_id)?.forEach(({ descuento }) => propias.add(descuento.id));
    const sus = new Map([...ordenes].filter(([id]) => propias.has(id)));
    return { lineas: suyas.map(lineaDe), ordenes: sus, recibos, paraMedir, devuelto };
  });
}

export class LectorDeRetencionesDrizzle implements LectorDeRetenciones {
  reasignacionesPorPagar() {
    return reasignacionesPorPagar();
  }

  async pagosSinComprobante({ conEmbargos }: { conEmbargos: boolean }): Promise<PagoSinComprobante[]> {
    const pagos = await filas<Omit<PagoSinComprobante, 'montoCentavos'> & { monto: string }>(sql`
      select g.id as "pagoId", g.anio, g.numero, g.fecha::text as fecha, g.monto::text as monto,
             g.de_embargo as "deEmbargo", planilla.lineas_de_la_retencion(null, g.id) > v.lineas as incompleto
        from planilla.pagos_de_retenciones g
        join lateral (select count(distinct n.linea_de_recibo_id) as lineas
                        from planilla.renglones_de_pago_de_retencion n where n.pago_id = g.id) v on v.lineas > 0
       where g.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid and g.estado = 'vigente'
         and g.comprobante_numero is null and (${conEmbargos} or not g.de_embargo)
       order by g.fecha, g.anio, g.numero`);
    return pagos.map(({ monto, ...pago }) => ({ ...pago, montoCentavos: aCentavos(monto) }));
  }

  async leer({ conEmbargos }: { conEmbargos: boolean }): Promise<RetencionesLeidas> {
    const todas = await filas<FilaRetenida>(consultaDeLineasRetenidas());
    const visibles = conEmbargos ? todas : todas.filter(({ clase }) => !esEmbargo(clase));
    return {
      personas: await personasDe(visibles),
      lineas: new Map(visibles.map((fila) => [fila.id, presentacionDe(fila)])),
      lineasPorBeneficiario: await lineasPorBeneficiario(visibles),
    };
  }
}
