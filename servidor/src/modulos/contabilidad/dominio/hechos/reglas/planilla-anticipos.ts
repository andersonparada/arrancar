import '../../../../core/contratos/planilla.contratos.js';
import type { EventosDominio } from '../../../../core/eventos/bus-eventos.js';
import { AnticipoDeAperturaPorRevisar, CondonacionDeAnticipoPendiente, HechoIncompleto } from '../errores-de-hechos.js';
import {
  datosDelEvento,
  type EventoParaRegla,
  type LineaPlanificada,
  type OrigenDePartida,
  type PartidaPlanificada,
  type PlanDeHecho,
  type ReglaDeHecho,
  type SiLoRecogioLaApertura,
} from '../plan-de-hecho.js';
import { formaSegunBancos, lineaDeBanco } from './ayudas-de-reglas.js';
import { glosaDe } from './glosas.js';

export const RECURSO_DE_ANTICIPOS_DE_PLANILLA = 'planilla.anticipos';

type Pagado = EventosDominio['planilla.anticipo_pagado'];

/** De dónde sale el anticipo: el banco de su movimiento, el efectivo de un retiro o la caja general sin banco (§9.3). */
function haberDelAnticipo(datos: Pagado, nombre: string): LineaPlanificada {
  if (datos.forma === 'efectivo_sin_banco') {
    return { rol: 'caja_general_de_planilla', debe: 0, haber: datos.montoCentavos };
  }
  if (datos.forma === 'efectivo_de_retiro') {
    return { rol: 'efectivo_para_planilla', debe: 0, haber: datos.montoCentavos };
  }
  if (!datos.cuentaBancariaId) throw new HechoIncompleto(nombre, 'cuentaBancariaId');
  return lineaDeBanco(datos.cuentaBancariaId, { haber: datos.montoCentavos });
}

const glosaDelAnticipo = ({ forma, fechaDeEntrega }: Pagado): string =>
  fechaDeEntrega === undefined
    ? `Anticipo de salario entregado (${forma})`
    : `Entregado el ${fechaDeEntrega.split('-').reverse().join('/')}, registrado al corregir el anticipo de otra persona`;

const origenDelAnticipo = (documentoId: string): OrigenDePartida => ({
  modulo: RECURSO_DE_ANTICIPOS_DE_PLANILLA,
  documentoId,
});

/** El anticipo correcto en efectivo sale de la misma cuenta de caja que abonó el que corrige (§37.29, 9). */
const cajaDelCorregido = ({ forma, corrigeDescuentoId }: Pagado) =>
  forma === 'efectivo_sin_banco' && corrigeDescuentoId ? { cajaDelOrigen: origenDelAnticipo(corrigeDescuentoId) } : {};

/**
 * Entregar un anticipo: nace la cuenta por cobrar al trabajador (su auxiliar) contra el banco o la caja. No se retiene ISR
 * ni se calcula IGSS: eso pasa cuando se devenga en la planilla que lo descuenta. Los movimientos de Bancos que tienen
 * origen no hacen partida propia, así que esta es la única partida del anticipo.
 */
export class ReglaDeAnticipoDePlanillaPagado implements ReglaDeHecho {
  readonly nombres = ['planilla.anticipo_pagado'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<Pagado>(evento);
    if (datos.montoCentavos <= 0) return { tipo: 'sin_partida', fechaDelHecho: datos.fecha };
    return {
      tipo: 'partida',
      partida: {
        fechaDelHecho: datos.fecha,
        glosa: glosaDe(glosaDelAnticipo(datos)),
        origen: origenDelAnticipo(datos.descuentoId),
        ...cajaDelCorregido(datos),
        lineas: [
          { rol: 'cuentas_por_cobrar_a_empleados', terceroId: datos.terceroId, debe: datos.montoCentavos, haber: 0 },
          haberDelAnticipo(datos, evento.nombre),
        ],
      },
    };
  }
}

type Anulado = EventosDominio['planilla.anticipo_anulado'];

const MOTIVO_DE_LA_ANULACION = {
  por_bancos: 'Anticipo de salario anulado: se anuló su movimiento en Bancos',
  no_salio: 'Anticipo de salario registrado por error: el dinero no salió de la caja',
  a_otra_persona: 'Anticipo de salario registrado por error: el dinero lo recibió otra persona',
} as const;

const motivoDeLaAnulacion = ({ entregaDeshecha, dineroDeLaCaja }: Anulado): string =>
  entregaDeshecha
    ? 'Entrega de anticipo marcada por error: el efectivo sigue en el retiro'
    : MOTIVO_DE_LA_ANULACION[dineroDeLaCaja ?? 'por_bancos'];

/** Si el dinero lo recibió otra persona, anular este anticipo espera a la partida del correcto: las dos o ninguna. */
const esperaAlCorrecto = ({ corregidoEnDescuentoId: valor }: Anulado) =>
  valor ? { requiereAntes: { evento: 'planilla.anticipo_pagado', llave: 'descuentoId', valor } } : {};

/** Salió a otra persona: el saldo del anterior en la apertura se cancela pasando por la caja. */
const partidaDeLaOtraPersona = (datos: Anulado, origen: OrigenDePartida): PartidaPlanificada => ({
  fechaDelHecho: datos.fechaDeAnulacion,
  glosa: glosaDe('Anticipo anterior al inicio registrado por error: el dinero salió a otra persona'),
  origen,
  accesoria: true,
  deLoRecogido: true,
  lineas: [
    { rol: 'caja_general_de_planilla', debe: datos.montoCentavos, haber: 0 },
    { rol: 'cuentas_por_cobrar_a_empleados', terceroId: datos.terceroId, debe: 0, haber: datos.montoCentavos },
  ],
});

/** Solo el anulado por error (lleva la respuesta sobre la caja): a otra persona, partida; no salió, pendiente. */
function siLoRecogioLaAperturaDe(datos: Anulado, origen: OrigenDePartida): SiLoRecogioLaApertura | undefined {
  if (!datos.dineroDeLaCaja) return undefined;
  const { nombreDelTrabajador: nombre, terceroId } = datos;
  return {
    alta: { evento: 'planilla.anticipo_pagado', llave: 'descuentoId', valor: datos.descuentoId },
    salida:
      datos.dineroDeLaCaja === 'a_otra_persona'
        ? { partida: partidaDeLaOtraPersona(datos, origen) }
        : { porRevisar: () => new AnticipoDeAperturaPorRevisar({ nombre, terceroId }) },
  };
}

/**
 * Anular un anticipo: si Bancos lo anuló sin inverso, su partida se cancela; si no, la partida contraria con la fecha de la
 * anulación (la original no se toca). Una condonación (entregado sin devolución, o cerrado con saldo) queda como hecho pendiente visible hasta que el
 * contador decida su tratamiento: no mueve la cuenta por cobrar. Si el original lo recogió la apertura (sin partida), lo
 * anulado por error se corrige como dice `siLoRecogioLaApertura`.
 * @throws CondonacionDeAnticipoPendiente
 */
export class ReglaDeAnticipoDePlanillaAnulado implements ReglaDeHecho {
  readonly nombres = ['planilla.anticipo_anulado'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<Anulado>(evento);
    if (datos.tipo === 'condonacion') {
      throw new CondonacionDeAnticipoPendiente({ terceroId: datos.terceroId, fecha: datos.fechaDeAnulacion });
    }
    const origen = origenDelAnticipo(datos.descuentoId);
    const siLoRecogioLaApertura = siLoRecogioLaAperturaDe(datos, origen);
    return {
      tipo: 'cancelacion',
      cancelacion: {
        fechaDelHecho: datos.fechaDeAnulacion,
        origen,
        cancelacion: formaSegunBancos(datos.anulacionEnBancos),
        motivo: motivoDeLaAnulacion(datos),
        ...esperaAlCorrecto(datos),
        ...(siLoRecogioLaApertura && { siLoRecogioLaApertura }),
      },
    };
  }
}
