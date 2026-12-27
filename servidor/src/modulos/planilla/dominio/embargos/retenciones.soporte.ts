/*
 * Devengado Q10,000.00 en cada período. Un embargo común solo puede tomar el 35 %; con alimentos, el 10 % adicional y sin
 * pasar entre todos del 50 %. Así, con alimentos tomando el 50 %, al común no le queda nada.
 */
import { alimentos, descuento } from '../calculo/embargos.soporte.js';
import type { ReciboMedido } from '../calculo/disputa-al-pagar.js';
import type { DescuentoDeCalculo } from '../calculo/entrada.js';
import type { OrdenParaMedir } from '../calculo/orden-para-medir.js';
import type { OficioDeAlimentos } from './alimentos-posteriores.js';
import type { LineaRetenida, OrdenDeLaRetencion, RetencionesDeUnaPersona } from './retencion.js';

const PARAMETROS = {
  embargoAlimentosMaxPct: '50',
  embargoComunMaxPct: '35',
  embargoAdicionalConAlimentosPct: '10',
  embargoTotalMaxConAlimentosPct: '50',
};
const DEVENGADO = 1_000_000;

export const MESES = {
  octubre: ['2026-10-01', '2026-10-31'],
  noviembre: ['2026-11-01', '2026-11-30'],
  diciembre: ['2026-12-01', '2026-12-31'],
} as const;
export type Mes = keyof typeof MESES;

const bases = (): Record<string, number> =>
  Object.fromEntries(
    ['0,0,0', '0,0,1', '0,1,0', '0,1,1', '1,0,0', '1,0,1', '1,1,0', '1,1,1'].map((llave) => [llave, DEVENGADO]),
  );

/** El recibo de un mes que se calculó solo con las órdenes dadas, cada una con lo que pidió. */
export function recibo(mes: Mes, pidieron: Record<string, number>): ReciboMedido {
  const [desde, hasta] = MESES[mes];
  return {
    periodo: { desde, hasta },
    enLaLiquidacion: false,
    datos: {
      version: 1,
      sinMedir: null,
      margen: { disponible: DEVENGADO, retenido: 0, noSuperaElMinimo: false },
      bases: bases(),
      piso: 0,
      parametros: PARAMETROS,
      reglas: { base: 'literal', combinacion: 'adicional' },
      fuentes: null,
      ordenes: Object.entries(pidieron).map(([descuentoId, pidio]) => ({
        descuentoId,
        pidio,
        corrio: true,
        alimentos: 'no' as const,
      })),
    },
  };
}

export function lineaRetenida(mes: Mes, cambios: Partial<LineaRetenida> = {}): LineaRetenida {
  const [desde, hasta] = MESES[mes];
  return {
    lineaId: mes,
    descuentoId: 'comun',
    clase: 'embargo_comun',
    trabajadorId: 'persona',
    reciboId: mes,
    planillaId: mes,
    periodoDesde: desde,
    periodoHasta: hasta,
    fechaDeDevengo: hasta,
    monto: 30_000,
    piso: 0,
    huboOtro: false,
    trasElCese: false,
    aclarada: false,
    devuelto: 0,
    cobrado: true,
    repartoPorFuente: null,
    reasignadoHacia: [],
    pagadoLibre: 0,
    pagadoLiberado: 0,
    reasignado: 0,
    liberable: 0,
    liberaciones: [],
    coincidencias: [],
    ...cambios,
  };
}

export const paraMedir = (dato: DescuentoDeCalculo, dudas: Partial<OrdenParaMedir> = {}): OrdenParaMedir => ({
  descuento: dato,
  pediria: null,
  sinLugar: false,
  otrasFechas: [],
  sinEfectoDesde: null,
  antecesoras: [],
  ...dudas,
});

export const comun = (cuota = 30_000) => paraMedir(descuento({ id: 'comun', cuota }));

/** Unos alimentos notificados en enero del año siguiente: no rigen en ningún período de los que se prueban. */
export const posteriores = (cambios: Partial<DescuentoDeCalculo> = {}) =>
  paraMedir(
    alimentos({
      id: 'alimentos',
      cuota: 500_000,
      fechaDeInicio: '2027-01-05',
      fechaDeNotificacion: '2027-01-05',
      ...cambios,
    }),
  );

export const oficio = (cambios: Partial<OficioDeAlimentos> = {}): OficioDeAlimentos => ({
  recibidaEl: '2027-01-05',
  porCompletar: false,
  inicioSegunElOficio: 'fecha',
  rigeDesde: '2027-01-01',
  traeAtrasos: 'no_los_ordena',
  montoDeAtrasos: null,
  alcanzaLoRetenido: 'no_lo_dice',
  ...cambios,
});

export const ordenDeRetencion = (cambios: Partial<OrdenDeLaRetencion> = {}): OrdenDeLaRetencion => ({
  descuentoId: 'comun',
  porCompletar: false,
  entregaOrdenada: 'al_beneficiario',
  porError: false,
  destino: null,
  detieneTodo: false,
  porAutorizar: false,
  cese: null,
  errorConfirmado: false,
  levantada: false,
  entregaPosterior: false,
  sobreElTotal: null,
  detenido: 0,
  oficios: [],
  ...cambios,
});

export interface Escenario {
  lineas: LineaRetenida[];
  ordenesDeHoy?: OrdenParaMedir[];
  /** El oficio de los alimentos posteriores, como está hoy y con cada cambio por autorizar. */
  oficios?: OficioDeAlimentos[];
  orden?: Partial<OrdenDeLaRetencion>;
}

/** Una persona con su embargo común y, si se dan, los alimentos que llegaron después. */
export function persona({
  lineas,
  ordenesDeHoy = [comun()],
  oficios = [],
  orden = {},
}: Escenario): RetencionesDeUnaPersona {
  const delRecibo = lineas.map((linea) => {
    const mes = linea.reciboId as Mes;
    return [mes, recibo(mes, { comun: linea.monto })] as const;
  });
  return {
    lineas,
    ordenes: new Map([
      ['comun', ordenDeRetencion(orden)],
      ['alimentos', ordenDeRetencion({ descuentoId: 'alimentos', oficios })],
    ]),
    recibos: new Map(delRecibo),
    paraMedir: new Map(lineas.map(({ reciboId }) => [reciboId, ordenesDeHoy])),
    devuelto: new Map(),
  };
}
