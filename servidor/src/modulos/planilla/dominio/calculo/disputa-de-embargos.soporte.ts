import { NATURALEZAS } from '../naturalezas.js';
import type { ContextoDeEmbargos } from './contexto-de-embargos.js';
import { conLaDisputaMedida } from './disputa-de-embargos.js';
import { descuento } from './embargos.soporte.js';
import { calcularEmbargos } from './embargos.js';
import { embargosFijadosDe, sinLosYaFijados } from './embargos-fijados.js';
import { CATALOGO, conceptoDe } from './entrada-de-ejemplo.soporte.js';
import type { DescuentoDeCalculo, ReglasDeEmbargo } from './entrada.js';
import { lineaDe } from './lineas.js';
import type { OrdenParaMedir } from './orden-para-medir.js';
import type { LineaCalculada } from './salida.js';

/* Devengado Q10,000.00 y 10 % de embargo común: entre los comunes caben Q1,000.00. */
export const SUELDO: LineaCalculada = lineaDe(
  conceptoDe('vacaciones_compensadas', {
    naturaleza: 'salario_ordinario',
    afectaciones: NATURALEZAS.salario_ordinario.afectaciones,
  }),
  { monto: 1_000_000, origen: 'sistema' },
);
export const MARGEN = { lineas: [SUELDO], disponible: 1_000_000, retenido: 0, noSuperaElMinimo: false };
export const PARAMETROS = {
  embargoAlimentosMaxPct: '50',
  embargoComunMaxPct: '10',
  embargoAdicionalConAlimentosPct: '10',
  embargoTotalMaxConAlimentosPct: '50',
};

export const orden = (id: string, dia: string, cambios: Partial<DescuentoDeCalculo> = {}): DescuentoDeCalculo =>
  descuento({ id, cuota: 70_000, fechaDeNotificacion: dia, registradoEn: `${dia} ${id}`, ...cambios });

export const medida = (dato: DescuentoDeCalculo, dudas: Partial<OrdenParaMedir> = {}): OrdenParaMedir => ({
  descuento: dato,
  pediria: null,
  sinLugar: false,
  otrasFechas: [],
  sinEfectoDesde: null,
  antecesoras: [],
  ...dudas,
});

function contextoDe(
  descuentos: DescuentoDeCalculo[],
  ordenesDeEmbargo: OrdenParaMedir[],
  embargos: ReglasDeEmbargo,
): ContextoDeEmbargos {
  return {
    entrada: {
      periodo: { desde: '2026-12-01', hasta: '2026-12-31' },
      complementaria: false,
      minimoDiario: null,
      descuentos,
      ordenesDeEmbargo,
      parametros: PARAMETROS,
      configuracion: { embargos },
    },
    conceptoPorId: new Map(CATALOGO.map((concepto) => [concepto.id, concepto])),
  };
}

/** Las líneas de embargo medidas; `ajustes` son líneas fijadas a mano. */
export function lineasMedidas(
  descuentos: DescuentoDeCalculo[],
  {
    ordenes = [] as OrdenParaMedir[],
    ajustes = {} as Record<string, number>,
    margen = MARGEN,
    parametros = PARAMETROS,
  } = {},
) {
  const contexto = contextoDe(descuentos, ordenes, {
    base: 'literal',
    combinacion: 'adicional',
    fueraDeLoPermitido: false,
  });
  contexto.entrada.parametros = parametros;
  const fijas = descuentos.flatMap((d) => {
    const monto = ajustes[d.id];
    if (monto === undefined) return [];
    const linea = lineaDe(conceptoDe('embargo_judicial'), {
      monto,
      origen: 'ajuste_manual',
      descuentoProgramadoId: d.id,
    });
    return [linea];
  });
  const fijados = embargosFijadosDe(contexto, fijas);
  const { lineas } = calcularEmbargos(sinLosYaFijados(contexto, fijas), { margen, fijados });
  return conLaDisputaMedida(contexto, { margen, lineas: [...fijas, ...lineas] });
}

/** Lo retenido y lo que de ello está en disputa, por orden. */
export const medir = (...datos: Parameters<typeof lineasMedidas>) =>
  Object.fromEntries(
    lineasMedidas(...datos).map((l) => [l.descuentoProgramadoId!, [l.monto, l.medicionDeEmbargo!.enDisputa]]),
  );
