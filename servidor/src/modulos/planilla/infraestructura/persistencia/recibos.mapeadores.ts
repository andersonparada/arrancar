import { randomUUID } from 'node:crypto';
import { deLaTransaccion } from '../../../core/base-datos/columnas.js';
import { aCentavos, deCentavos } from '../../../core/compartido/dominio/centavos.js';
import type { PlanillaParaLeer } from '../../aplicacion/puertos/puertos-de-calculo.js';
import type { ReciboParaGuardar } from '../../aplicacion/puertos/puertos-de-recibos.js';
import type { LineaGuardada, ReciboAjustado } from '../../dominio/ajuste-de-linea.js';
import type { BasesDelRecibo, LineaCalculada } from '../../dominio/calculo/salida.js';
import type { TotalesDelRecibo } from '../../dominio/calculo/totales.js';
import type { conceptos } from './conceptos.tablas.js';
import type { lineasDeRecibo } from './lineas-de-recibo.tablas.js';
import type { AvisoDeRecibo, recibos } from './recibos.tablas.js';

type FilaDeReciboNueva = typeof recibos.$inferInsert & { id: string; localidadId: string; grupoDePagoId: string };

/** La empresa de la transacción como valor de la columna (la base la fija; Drizzle acepta el SQL en el insert). */
const empresaDeLaTransaccion = (): string => deLaTransaccion.empresa() as unknown as string;

const dinero = (centavos: number): string => deCentavos(centavos);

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
    origen: linea.origen,
    novedadId: linea.novedadId,
    motivoDeAjuste: linea.motivoDeAjuste ?? null,
    pendienteNoDescontado: dinero(linea.pendienteNoDescontado),
    semanaDesde: linea.semanaDesde,
    periodoDePrestacion: linea.periodoDePrestacion ?? null,
    ...ubicacionDe(recibo),
  };
}

const afectacionesDe = (linea: typeof lineasDeRecibo.$inferSelect): LineaCalculada['afectaciones'] => ({
  afectaSeguridadSocial: linea.afectaSeguridadSocial,
  afectaIsr: linea.afectaIsr,
  afectaIndemnizacion: linea.afectaIndemnizacion,
  afectaAguinaldoBono14: linea.afectaAguinaldoBono14,
  afectaVacaciones: linea.afectaVacaciones,
  cuentaParaMinimo: linea.cuentaParaMinimo,
});

/** Lo que de la fila pasa tal cual al dominio. */
const pasaTalCual = ({
  novedadId,
  semanaDesde,
  periodoDePrestacion,
  motivoDeAjuste,
}: typeof lineasDeRecibo.$inferSelect) => ({
  novedadId,
  semanaDesde,
  periodoDePrestacion,
  motivoDeAjuste,
});

/** Una línea leída de la base como la usa el dominio (en centavos, con el código del concepto). */
export function lineaGuardada(fila: {
  linea: typeof lineasDeRecibo.$inferSelect;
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
export const totalesDelRecibo = ({ bases, totales }: ReciboAjustado) => montosDelRecibo({ bases, totales });

/** El aviso del salario mínimo se vuelve a decidir con las líneas nuevas; los demás avisos del recibo no cambian. */
export function avisosDespuesDelAjuste(
  avisos: readonly AvisoDeRecibo[],
  bajoElMinimo: boolean | null,
): AvisoDeRecibo[] {
  if (bajoElMinimo === null) return [...avisos];
  const sinMinimo = avisos.filter(({ codigo }) => codigo !== 'salario_bajo_el_minimo');
  return bajoElMinimo ? [...sinMinimo, { codigo: 'salario_bajo_el_minimo', detalle: null }] : sinMinimo;
}
