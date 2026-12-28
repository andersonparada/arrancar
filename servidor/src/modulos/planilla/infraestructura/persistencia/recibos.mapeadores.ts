import { randomUUID } from 'node:crypto';
import { deLaTransaccion } from '../../../core/base-datos/columnas.js';
import { aCentavos, deCentavos } from '../../../core/compartido/dominio/centavos.js';
import type { PlanillaParaLeer } from '../../aplicacion/puertos/puertos-de-calculo.js';
import type { ReciboParaGuardar } from '../../aplicacion/puertos/puertos-de-recibos.js';
import type { LineaGuardada, ReciboRecalculado } from '../../dominio/ajuste-de-linea.js';
import { TRATAMIENTO_DE_AVISOS_DE_DESCUENTOS } from '../../dominio/calculo/avisos-de-descuentos-por-rotulo.js';
import type { BasesDelRecibo, LineaCalculada, RepartoPorFuente } from '../../dominio/calculo/salida.js';
import type { TotalesDelRecibo } from '../../dominio/calculo/totales.js';
import type { conceptos } from './conceptos.tablas.js';
import type { FilaDeLineaDeRecibo, lineasDeRecibo, RepartoPorFuenteGuardado } from './lineas-de-recibo.tablas.js';
import { medicionDelRecibo, origenDeLaLinea } from './medicion-de-disputa.mapeador.js';
import type { AvisoDeRecibo, recibos } from './recibos.tablas.js';

type FilaDeReciboNueva = typeof recibos.$inferInsert & { id: string; localidadId: string; grupoDePagoId: string };

/** La empresa de la transacción como valor de la columna (la base la fija; Drizzle acepta el SQL en el insert). */
const empresaDeLaTransaccion = (): string => deLaTransaccion.empresa() as unknown as string;

const dinero = (centavos: number): string => deCentavos(centavos);

/** El reparto por fuente en dinero como texto, para la columna; sin reparto, nulo. */
export const repartoAColumna = (reparto: RepartoPorFuente | null | undefined): RepartoPorFuenteGuardado | null =>
  reparto === null || reparto === undefined
    ? null
    : {
        salarial: dinero(reparto.salarial),
        indemnizacion: dinero(reparto.indemnizacion),
        aguinaldo: dinero(reparto.aguinaldo),
        bono14: dinero(reparto.bono14),
      };

/** El reparto de la columna en centavos, para el dominio. */
const repartoDeColumna = (reparto: RepartoPorFuenteGuardado | null): RepartoPorFuente | null =>
  reparto === null
    ? null
    : {
        salarial: aCentavos(reparto.salarial),
        indemnizacion: aCentavos(reparto.indemnizacion),
        aguinaldo: aCentavos(reparto.aguinaldo),
        bono14: aCentavos(reparto.bono14),
      };

/** De quién es el recibo y dónde se imputa. */
const personaDelRecibo = (persona: ReciboParaGuardar['persona']) => ({
  trabajadorId: persona.trabajadorId,
  relacionId: persona.relacionId,
  condicionId: persona.condicionId,
  grupoDePagoId: persona.grupoDePagoId,
  localidadId: persona.localidadId,
  departamentoId: persona.departamentoId,
});

/** La fila de un recibo nuevo con su identificador, para que sus líneas y su costo lo apunten. */
export function filaDeRecibo(planilla: PlanillaParaLeer, datos: ReciboParaGuardar): FilaDeReciboNueva {
  const { persona, numeracion, recibo } = datos;
  return {
    id: randomUUID(),
    empresaId: empresaDeLaTransaccion(),
    planillaId: planilla.planillaId,
    numero: numeracion.numero,
    anio: numeracion.anio,
    ...personaDelRecibo(persona),
    tramosCubiertos: persona.tramosCubiertos ?? null,
    periodoDesde: datos.periodo?.desde ?? planilla.desde,
    periodoHasta: datos.periodo?.hasta ?? planilla.hasta,
    tipoDePlanilla: planilla.tipo,
    afiliadoIgss: recibo.afiliadoIgss,
    cotizaIgss: recibo.cotizaIgss,
    sinDocumento: recibo.sinDocumento,
    diasPagados: recibo.diasPagados,
    diasLaborados: recibo.diasLaborados,
    ...montosDelRecibo({ bases: recibo.bases, totales: recibo }),
    avisos: recibo.avisos,
    ...medicionDelRecibo(recibo.lineas),
  };
}

/** La localidad y el grupo que las tablas hijas copian del recibo. */
const ubicacionDe = ({ localidadId, grupoDePagoId }: { localidadId: string; grupoDePagoId: string }) => ({
  localidadId,
  grupoDePagoId,
});

type LineaParaGuardar = LineaCalculada & { id?: string; motivoDeAjuste?: string | null };

/** La fila de una línea de un recibo (que ya tiene su identificador, localidad y grupo). */
export function filaDeLinea(
  linea: LineaParaGuardar,
  recibo: { id: string; localidadId: string; grupoDePagoId: string },
): typeof lineasDeRecibo.$inferInsert {
  return {
    ...(linea.id === undefined ? {} : { id: linea.id }),
    empresaId: empresaDeLaTransaccion(),
    reciboId: recibo.id,
    conceptoId: linea.conceptoId,
    tipo: linea.tipo,
    naturaleza: linea.naturaleza,
    ...linea.afectaciones,
    cantidad: linea.cantidad,
    valor: linea.valor,
    base: linea.base === null ? null : dinero(linea.base),
    monto: dinero(linea.monto),
    ...origenDeLaLinea(linea),
    pendienteNoDescontado: dinero(linea.pendienteNoDescontado),
    semanaDesde: linea.semanaDesde,
    fechaDelAsueto: linea.fechaDelAsueto ?? null,
    ...prestacionDe(linea),
    ...ubicacionDe(recibo),
  };
}

/** La fecha que un complemento completa y lo que de él es tiempo perdido. */
const complementoDe = (linea: Pick<LineaCalculada, 'fecha' | 'tiempoPerdido'>) => ({
  fecha: linea.fecha ?? null,
  tiempoPerdido: linea.tiempoPerdido ? dinero(linea.tiempoPerdido) : null,
});

/** El período de prestación de la línea y, si es un embargo del finiquito, lo que tomó de cada fuente. */
const prestacionDe = (
  linea: Pick<LineaCalculada, 'periodoDePrestacion' | 'repartoPorFuente' | 'montoAjustado' | 'fecha' | 'tiempoPerdido'>,
) => ({
  ...complementoDe(linea),
  periodoDePrestacion: linea.periodoDePrestacion ?? null,
  montoAjustado: linea.montoAjustado === undefined || linea.montoAjustado === null ? null : dinero(linea.montoAjustado),
  repartoPorFuente: repartoAColumna(linea.repartoPorFuente),
});

const afectacionesDe = (linea: FilaDeLineaDeRecibo): LineaCalculada['afectaciones'] => ({
  afectaSeguridadSocial: linea.afectaSeguridadSocial,
  afectaIsr: linea.afectaIsr,
  afectaIndemnizacion: linea.afectaIndemnizacion,
  afectaAguinaldoBono14: linea.afectaAguinaldoBono14,
  afectaVacaciones: linea.afectaVacaciones,
  cuentaParaMinimo: linea.cuentaParaMinimo,
  afectaBaseEmbargable: linea.afectaBaseEmbargable,
});

/** Lo que de la fila pasa tal cual al dominio. */
const pasaTalCual = ({
  novedadId,
  descuentoProgramadoId,
  semanaDesde,
  fechaDelAsueto,
  periodoDePrestacion,
  motivoDeAjuste,
  origenAntesDelAjuste,
  repartoPorFuente,
  fecha,
  tiempoPerdido,
  beneficiarioAcreditadoId,
}: FilaDeLineaDeRecibo) => ({
  beneficiarioAcreditadoId,
  fecha,
  tiempoPerdido: tiempoPerdido === null ? null : aCentavos(tiempoPerdido),
  novedadId,
  descuentoProgramadoId,
  semanaDesde,
  fechaDelAsueto,
  periodoDePrestacion,
  motivoDeAjuste,
  origenAntesDelAjuste,
  repartoPorFuente: repartoDeColumna(repartoPorFuente),
});

/** Una línea leída de la base como la usa el dominio (en centavos, con el código del concepto). */
export function lineaGuardada(fila: {
  linea: FilaDeLineaDeRecibo;
  codigo: typeof conceptos.$inferSelect.codigo;
  claveDeSistema: typeof conceptos.$inferSelect.claveDeSistema;
}): LineaGuardada {
  const { linea } = fila;
  return {
    id: linea.id,
    conceptoId: linea.conceptoId,
    codigo: fila.codigo,
    claveDeSistema: fila.claveDeSistema,
    tipo: linea.tipo,
    naturaleza: linea.naturaleza,
    afectaciones: afectacionesDe(linea),
    cantidad: linea.cantidad,
    valor: linea.valor,
    base: linea.base === null ? null : aCentavos(linea.base),
    monto: aCentavos(linea.monto),
    origen: linea.origen as LineaGuardada['origen'],
    ...pasaTalCual(linea),
    pendienteNoDescontado: aCentavos(linea.pendienteNoDescontado),
    montoAjustado: linea.montoAjustado === null ? null : aCentavos(linea.montoAjustado),
  };
}

/** Las columnas de dinero del recibo (bases, totales y estado de pago), que también cambian con un ajuste. */
function montosDelRecibo({ bases, totales }: { bases: BasesDelRecibo; totales: TotalesDelRecibo }) {
  return {
    baseSeguridadSocial: dinero(bases.seguridadSocial),
    baseIsr: dinero(bases.isr),
    baseOrdinaria: dinero(bases.ordinaria),
    baseIndemnizacion: dinero(bases.indemnizacion),
    baseVacaciones: dinero(bases.vacaciones),
    devengado: dinero(totales.devengado),
    especie: dinero(totales.especie),
    descuentos: dinero(totales.descuentos),
    neto: dinero(totales.neto),
    aportes: dinero(totales.aportes),
    provisiones: dinero(totales.provisiones),
    estadoDePago: totales.neto === 0 ? ('sin_pago' as const) : ('pendiente' as const),
  };
}

/** Las columnas del recibo que cambian con un ajuste: bases y totales. */
export const totalesDelRecibo = ({ bases, totales }: ReciboRecalculado) => montosDelRecibo({ bases, totales });

const CODIGOS_DE_EMBARGOS = new Set(Object.keys(TRATAMIENTO_DE_AVISOS_DE_DESCUENTOS));

/**
 * El aviso del salario mínimo y los de los embargos se vuelven a decidir con las líneas nuevas; los demás avisos del
 * recibo no cambian, salvo el de la cuota del IGSS recortada, que se agrega.
 */
export function avisosDespuesDelAjuste(
  avisos: readonly AvisoDeRecibo[],
  ajuste: Pick<ReciboRecalculado, 'bajoElMinimo' | 'avisosDeEmbargos' | 'cuotaRecortada'>,
): AvisoDeRecibo[] {
  const { bajoElMinimo, avisosDeEmbargos, cuotaRecortada } = ajuste;
  let resultado = [...avisos];
  if (cuotaRecortada) {
    resultado = [...resultado.filter(({ codigo }) => codigo !== cuotaRecortada.codigo), cuotaRecortada];
  }
  if (bajoElMinimo !== null) {
    resultado = resultado.filter(({ codigo }) => codigo !== 'salario_bajo_el_minimo');
    if (bajoElMinimo) resultado.push({ codigo: 'salario_bajo_el_minimo', detalle: null });
  }
  if (avisosDeEmbargos === null) return resultado;
  return [...resultado.filter(({ codigo }) => !CODIGOS_DE_EMBARGOS.has(codigo)), ...avisosDeEmbargos];
}
