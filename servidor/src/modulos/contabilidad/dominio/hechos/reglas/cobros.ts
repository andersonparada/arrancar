import '../../../../core/contratos/cuentas-por-cobrar.contratos.js';
import type { EventosDominio } from '../../../../core/eventos/bus-eventos.js';
import {
  datosDelEvento,
  type EventoParaRegla,
  type LineaPlanificada,
  type PartidaPlanificada,
  type PlanDeHecho,
  type ReglaDeHecho,
} from '../plan-de-hecho.js';
import {
  aplicacionDelAnticipo,
  delCliente,
  lineaDelDinero,
  rolDeEsteCobro,
  ROL_DE_LA_RETENCION,
  type Cobrado,
} from './cobros-lineas.js';
import { glosaDe } from './glosas.js';
import { planSinRegla } from './ventas-sin-regla.js';

export const RECURSO_DE_COBROS = 'cuentas-por-cobrar.cobros';

const FORMAS_CON_PARTIDA: readonly string[] = ['deposito', 'nota_ligada', 'solo_retenciones', 'directo', 'caja'];

/** Por qué un cobro todavía no tiene partida; `null` si la tiene. */
function porQueSinRegla(cobro: Cobrado): string | null {
  const { forma, montoCentavos, retenciones } = cobro;
  if (!FORMAS_CON_PARTIDA.includes(forma)) return 'Esta forma de cobro todavía no se registra sola.';
  if (montoCentavos > 0 && forma !== 'nota_ligada' && !rolDeEsteCobro(cobro)) {
    return 'El cobro con tarjeta todavía no se registra solo.';
  }
  const sinImpuesto = retenciones.some((retencion) => !retencion.impuesto);
  return sinImpuesto ? 'La retención de este cobro no dice si es de IVA o de ISR.' : null;
}

/** El recibo de una certificación se asienta entero con la fecha de la factura, no con la del dinero (§8.8). */
function enSuFechaContable(cobro: Cobrado): Cobrado {
  const { fechaContable } = cobro;
  if (!fechaContable) return cobro;
  const desde = <T extends { fecha: string }>(uno: T): T =>
    uno.fecha > fechaContable ? uno : { ...uno, fecha: fechaContable };
  const { aplicaciones, retenciones } = cobro;
  return { ...cobro, fecha: fechaContable, aplicaciones: aplicaciones.map(desde), retenciones: retenciones.map(desde) };
}

/** Lo que el cobro rebaja en cada fecha (dinero y retenciones). */
function rebajasPorFecha({ aplicaciones, retenciones }: Cobrado): Map<string, number> {
  const porFecha = new Map<string, number>();
  for (const { fecha, montoCentavos } of [...aplicaciones, ...retenciones]) {
    porFecha.set(fecha, (porFecha.get(fecha) ?? 0) + montoCentavos);
  }
  return porFecha;
}

/** El día del cobro: entra el dinero y la retención; abona Clientes lo de ese día y Anticipos lo demás. */
function lineasDelDia(cobro: Cobrado, porFecha: ReadonlyMap<string, number>): LineaPlanificada[] {
  const { clienteId, fecha, saldoAFavorCentavos, retenciones } = cobro;
  const dinero = lineaDelDinero(cobro);
  const retenidas = retenciones.map((una) => ({
    rol: ROL_DE_LA_RETENCION[una.impuesto!],
    debe: una.montoCentavos,
    haber: 0,
  }));
  const despues = [...porFecha].reduce((suma, [dia, monto]) => (dia > fecha ? suma + monto : suma), 0);
  return [
    ...(dinero ? [dinero] : []),
    ...retenidas,
    { ...delCliente('clientes', clienteId), debe: 0, haber: porFecha.get(fecha) ?? 0 },
    { ...delCliente('anticipos_de_clientes', clienteId), debe: 0, haber: saldoAFavorCentavos + despues },
  ];
}

function partidasDelCobro(cobro: Cobrado): PartidaPlanificada[] {
  const origen = { modulo: RECURSO_DE_COBROS, documentoId: cobro.cobroId };
  const partida = (fecha: string, glosa: string, lineas: LineaPlanificada[]) => ({
    ...{ fechaDelHecho: fecha, glosa: glosaDe(glosa), origen, lineas, soloSiCambiaDeCuenta: true },
  });
  const porFecha = rebajasPorFecha(cobro);
  const posteriores = [...porFecha].filter(([dia]) => dia > cobro.fecha);
  return [
    partida(cobro.fecha, 'Cobro a un cliente', lineasDelDia(cobro, porFecha)),
    ...posteriores.map(([dia, monto]) => ({
      ...partida(dia, 'Anticipo aplicado a un cargo posterior al cobro', aplicacionDelAnticipo(cobro.clienteId, monto)),
      accesoria: true,
    })),
  ];
}

/** Lo que entra por un cobro contra Clientes y, lo que sobra, Anticipos de clientes. */
export class ReglaDeCobroRegistrado implements ReglaDeHecho {
  readonly nombres = ['cuentas-por-cobrar.cobro_registrado'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const cobro = datosDelEvento<Cobrado>(evento);
    const porQue = porQueSinRegla(cobro);
    if (porQue) return planSinRegla(evento, { porQue });
    const partidas = partidasDelCobro(enSuFechaContable(cobro));
    return partidas.length === 1 ? { tipo: 'partida', partida: partidas[0]! } : { tipo: 'partidas', partidas };
  }
}

/** Anular un recibo deshace todo lo que tiene: el cobro y lo que de él se aplicó después. */
export class ReglaDeCobroAnulado implements ReglaDeHecho {
  readonly nombres = ['cuentas-por-cobrar.cobro_anulado'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<EventosDominio['cuentas-por-cobrar.cobro_anulado']>(evento);
    return {
      tipo: 'cancelacion',
      cancelacion: {
        fechaDelHecho: datos.fechaDeAnulacion,
        origen: { modulo: RECURSO_DE_COBROS, documentoId: datos.cobroId },
        cancelacion:
          datos.anulacionEnBancos === 'sin_inverso' ? { forma: 'cancelar', sinVeto: true } : { forma: 'reversar' },
        motivo: 'Recibo anulado en Ventas',
      },
    };
  }
}
