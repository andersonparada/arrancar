import { anioConNumero } from '../../../../core/compartido/dominio/numero-con-anio.js';
import '../../../../core/contratos/planilla.contratos.js';
import type { EventosDominio } from '../../../../core/eventos/bus-eventos.js';
import { HechoIncompleto } from '../errores-de-hechos.js';
import {
  datosDelEvento,
  type EventoParaRegla,
  type LineaPlanificada,
  type PlanDeHecho,
  type ReglaDeHecho,
} from '../plan-de-hecho.js';
import { formaSegunBancos, lineaDeBanco } from './ayudas-de-reglas.js';
import { glosaDe } from './glosas.js';
import { nombreEnGlosa } from './nombres-en-glosas.js';

export const RECURSO_DE_PAGOS_DE_PLANILLA = 'planilla.pagos';
export const RECURSO_DE_RETIROS_DE_PLANILLA = 'planilla.retiros';
export const RECURSO_DE_LIQUIDACIONES_DE_PLANILLA = 'planilla.liquidaciones-de-retiros';

type Pago = EventosDominio['planilla.pago_registrado'];

/** De dónde sale lo pagado: el banco del movimiento, el efectivo del retiro o la caja general sin banco (§9.3). */
function haberDelPago(datos: Pago, nombre: string): LineaPlanificada {
  const monto = datos.montoCentavos;
  if (datos.forma === 'efectivo') return { rol: 'efectivo_para_planilla', debe: 0, haber: monto };
  if (datos.forma === 'efectivo_sin_banco') return { rol: 'caja_general_de_planilla', debe: 0, haber: monto };
  if (!datos.cuentaBancariaId) throw new HechoIncompleto(nombre, 'cuentaBancariaId');
  return lineaDeBanco(datos.cuentaBancariaId, { haber: monto });
}

/** Lo que se le debía a cada persona, sumado por tercero (sin tercero si la empresa pidió los sueldos agregados). */
function debeDeSueldos(recibos: Pago['recibos']): LineaPlanificada[] {
  const porTercero = new Map<string | null, number>();
  for (const { terceroId, montoCentavos } of recibos) {
    porTercero.set(terceroId, (porTercero.get(terceroId) ?? 0) + montoCentavos);
  }
  return [...porTercero.entries()].map(([terceroId, monto]) => ({
    rol: 'sueldos_por_pagar',
    terceroId,
    debe: monto,
    haber: 0,
  }));
}

/** «Corrige el pago 2027-14: se entregó el 09/01/2027», en la reversa y en el pago nuevo. */
function glosaDeLaCorreccion({ anio, numero, entregadoEl }: NonNullable<Pago['correccion']>): string {
  const [a, mes, dia] = entregadoEl.split('-');
  return `Corrige el pago ${anioConNumero(anio, numero)}: se entregó el ${dia}/${mes}/${a}`;
}

/** Pagar recibos cancela sueldos por pagar por persona contra el banco, el efectivo del retiro o la caja general. */
export class ReglaDePagoDePlanillaRegistrado implements ReglaDeHecho {
  readonly nombres = ['planilla.pago_registrado'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<Pago>(evento);
    if (datos.montoCentavos <= 0) return { tipo: 'sin_partida', fechaDelHecho: datos.fecha };
    return {
      tipo: 'partida',
      partida: {
        fechaDelHecho: datos.fecha,
        glosa: glosaDe(
          datos.correccion
            ? glosaDeLaCorreccion(datos.correccion)
            : `Pago ${anioConNumero(datos.anio, datos.numero)} de planilla (${nombreEnGlosa(datos.forma)})`,
        ),
        origen: { modulo: RECURSO_DE_PAGOS_DE_PLANILLA, documentoId: datos.pagoId },
        lineas: [...debeDeSueldos(datos.recibos), haberDelPago(datos, evento.nombre)],
      },
    };
  }
}

/** Anular un pago: se cancela si Bancos no dejó inverso; si no, la partida contraria con la fecha de la anulación. */
export class ReglaDePagoDePlanillaAnulado implements ReglaDeHecho {
  readonly nombres = ['planilla.pago_anulado'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<EventosDominio['planilla.pago_anulado']>(evento);
    return {
      tipo: 'cancelacion',
      cancelacion: {
        fechaDelHecho: datos.fechaDeAnulacion,
        origen: { modulo: RECURSO_DE_PAGOS_DE_PLANILLA, documentoId: datos.pagoId },
        cancelacion: formaSegunBancos(datos.anulacionEnBancos),
        motivo: datos.correccion
          ? glosaDeLaCorreccion(datos.correccion)
          : `Pago ${anioConNumero(datos.anio, datos.numero)} de planilla anulado`,
      },
    };
  }
}

/**
 * Una persona no recibió el efectivo de un pago sin banco: su parte vuelve a la caja general y a sueldos por pagar. Es
 * accesoria del pago: si luego se anula el pago entero, las dos partidas se deshacen juntas y la suma queda en cero.
 */
export class ReglaDeEntregaDePagoDeshecha implements ReglaDeHecho {
  readonly nombres = ['planilla.entrega_de_pago_deshecha'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<EventosDominio['planilla.entrega_de_pago_deshecha']>(evento);
    if (datos.montoCentavos <= 0) return { tipo: 'sin_partida', fechaDelHecho: datos.fecha };
    const alReves = debeDeSueldos(datos.recibos).map((linea) => ({ ...linea, debe: 0, haber: linea.debe }));
    return {
      tipo: 'partida',
      partida: {
        fechaDelHecho: datos.fecha,
        glosa: glosaDe(
          `Pago ${anioConNumero(datos.anio, datos.numero)} de planilla: entrega marcada por error, queda por pagar`,
        ),
        origen: { modulo: RECURSO_DE_PAGOS_DE_PLANILLA, documentoId: datos.pagoId },
        accesoria: true,
        lineas: [{ rol: 'caja_general_de_planilla', debe: datos.montoCentavos, haber: 0 }, ...alReves],
      },
    };
  }
}

/** Retirar efectivo para pagar planilla: sale del banco y queda como efectivo para planilla. */
export class ReglaDeRetiroDePlanillaAbierto implements ReglaDeHecho {
  readonly nombres = ['planilla.retiro_abierto'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<EventosDominio['planilla.retiro_abierto']>(evento);
    if (datos.montoCentavos <= 0) return { tipo: 'sin_partida', fechaDelHecho: datos.fecha };
    if (!datos.cuentaBancariaId) throw new HechoIncompleto(evento.nombre, 'cuentaBancariaId');
    return {
      tipo: 'partida',
      partida: {
        fechaDelHecho: datos.fecha,
        glosa: glosaDe(`Retiro de efectivo ${anioConNumero(datos.anio, datos.numero)} para planilla`),
        origen: { modulo: RECURSO_DE_RETIROS_DE_PLANILLA, documentoId: datos.retiroId },
        lineas: [
          { rol: 'efectivo_para_planilla', debe: datos.montoCentavos, haber: 0 },
          lineaDeBanco(datos.cuentaBancariaId, { haber: datos.montoCentavos }),
        ],
      },
    };
  }
}

/** Anular un retiro sin pagos: se cancela si Bancos no dejó inverso; si no, se reversa con la fecha de la anulación. */
export class ReglaDeRetiroDePlanillaAnulado implements ReglaDeHecho {
  readonly nombres = ['planilla.retiro_anulado'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<EventosDominio['planilla.retiro_anulado']>(evento);
    return {
      tipo: 'cancelacion',
      cancelacion: {
        fechaDelHecho: datos.fechaDeAnulacion,
        origen: { modulo: RECURSO_DE_RETIROS_DE_PLANILLA, documentoId: datos.retiroId },
        cancelacion: formaSegunBancos(datos.anulacionEnBancos),
        motivo: `Retiro ${anioConNumero(datos.anio, datos.numero)} de planilla anulado`,
      },
    };
  }
}

type Liquidacion = EventosDominio['planilla.retiro_liquidado'];

/**
 * El faltante: cobrado al custodio (su tercero es obligatorio, A3) o pérdida no deducible, que es lo conservador. Sin un
 * destino con faltante el evento está incompleto: no se adivina.
 */
function debeDelFaltante(datos: Liquidacion, nombre: string): LineaPlanificada[] {
  const monto = datos.faltanteCentavos;
  if (monto <= 0) return [];
  if (datos.destinoDelFaltante === 'perdida' || datos.destinoDelFaltante === null) {
    return [{ rol: 'perdidas_no_deducibles', debe: monto, haber: 0 }];
  }
  if (!datos.custodioTerceroId) throw new HechoIncompleto(nombre, 'custodioTerceroId');
  return [
    {
      rol: 'prestamos_y_deudas_de_empleados',
      terceroId: datos.custodioTerceroId,
      alternativa: { rol: 'cuentas_por_cobrar_a_empleados' },
      debe: monto,
      haber: 0,
    },
  ];
}

/** Liquidar un retiro: lo devuelto vuelve al banco (que puede ser otra cuenta, A2) y el faltante va a su destino. */
export class ReglaDeRetiroDePlanillaLiquidado implements ReglaDeHecho {
  readonly nombres = ['planilla.retiro_liquidado'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<Liquidacion>(evento);
    const total = datos.sobranteCentavos + datos.faltanteCentavos;
    if (total <= 0) return { tipo: 'sin_partida', fechaDelHecho: datos.fecha };
    const cuenta = datos.cuentaDeDepositoId ?? datos.cuentaBancariaId;
    const deposito = datos.sobranteCentavos > 0 ? [lineaDeBanco(cuenta, { debe: datos.sobranteCentavos })] : [];
    return {
      tipo: 'partida',
      partida: {
        fechaDelHecho: datos.fecha,
        glosa: glosaDe(`Liquidación del retiro ${anioConNumero(datos.anio, datos.numero)} de planilla`),
        origen: { modulo: RECURSO_DE_LIQUIDACIONES_DE_PLANILLA, documentoId: datos.retiroId },
        lineas: [
          ...deposito,
          ...debeDelFaltante(datos, evento.nombre),
          { rol: 'efectivo_para_planilla', debe: 0, haber: total },
        ],
      },
    };
  }
}
