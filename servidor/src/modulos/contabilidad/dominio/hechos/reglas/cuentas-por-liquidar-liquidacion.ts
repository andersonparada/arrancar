import '../../../../core/contratos/cuentas-por-liquidar.contratos.js';
import type { EventosDominio } from '../../../../core/eventos/bus-eventos.js';
import { DestinoDeLoNoLiquidadoSinRegla, HechoIncompleto } from '../errores-de-hechos.js';
import {
  datosDelEvento,
  type EventoParaRegla,
  type LineaPlanificada,
  type PlanDeHecho,
  type ReglaDeHecho,
} from '../plan-de-hecho.js';
import { formaSegunBancos, lineaDeBanco } from './ayudas-de-reglas.js';
import { glosaDe } from './glosas.js';

export const RECURSO_DE_LIQUIDACIONES_DE_ANTICIPOS = 'cuentas-por-liquidar.liquidaciones';

type DatosDeLaLiquidacion = EventosDominio['cuentas-por-liquidar.anticipo_liquidado'];

/** Lo que quedó sin liquidar como sueldo: la liquidación entera la asienta el contador a mano (CT-ORI-r). */
export const laAsientaElContador = (evento: EventoParaRegla): boolean => {
  const { destinoDeNoLiquidado, noLiquidadoCentavos } = datosDelEvento<DatosDeLaLiquidacion>(evento);
  return destinoDeNoLiquidado === 'renta_del_trabajo' && noLiquidadoCentavos > 0;
};

/** La cuenta que recibe lo que quedó sin liquidar: lo que se cobra al empleado o la pérdida. */
function rolDeLoNoLiquidado({ destinoDeNoLiquidado }: DatosDeLaLiquidacion) {
  if (destinoDeNoLiquidado === null)
    throw new HechoIncompleto('cuentas-por-liquidar.anticipo_liquidado', 'destinoDeNoLiquidado');
  return destinoDeNoLiquidado === 'cobrar' ? 'cuentas_por_cobrar_a_empleados' : 'perdidas_no_deducibles';
}

/**
 * La liquidación que asienta el contador. Es un plan y no un error: así la de antes del inicio, que la apertura ya
 * incluye, queda `anterior_al_inicio` sin pedirle nada a nadie.
 */
function planDelContador(fechaDelHecho: string): PlanDeHecho {
  const { codigo, message: detalle } = new DestinoDeLoNoLiquidadoSinRegla('renta_del_trabajo');
  return { tipo: 'sin_regla', fechaDelHecho, codigo, detalle };
}

/** La devolución entra al banco; lo no liquidado baja el anticipo contra su destino. */
function lineasDeLoQueSobra(datos: DatosDeLaLiquidacion): LineaPlanificada[] {
  const lineas: LineaPlanificada[] = [];
  if (datos.devueltoCentavos > 0) {
    if (!datos.cuentaBancariaDeDevolucionId)
      throw new HechoIncompleto('cuentas-por-liquidar.anticipo_liquidado', 'cuentaBancariaDeDevolucionId');
    lineas.push(lineaDeBanco(datos.cuentaBancariaDeDevolucionId, { debe: datos.devueltoCentavos }));
  }
  if (datos.noLiquidadoCentavos > 0)
    lineas.push({ rol: rolDeLoNoLiquidado(datos), debe: datos.noLiquidadoCentavos, haber: 0 });
  const salido = datos.devueltoCentavos + datos.noLiquidadoCentavos;
  if (salido > 0) lineas.push({ rol: 'anticipos_por_liquidar', debe: 0, haber: salido });
  return lineas;
}

/** Lo gastado de más se reembolsó: sale del banco y cierra lo que el anticipo quedó debiendo al beneficiario. */
function lineasDelReembolso(datos: DatosDeLaLiquidacion): LineaPlanificada[] {
  if (datos.reembolsadoCentavos <= 0) return [];
  if (!datos.cuentaBancariaDeReembolsoId)
    throw new HechoIncompleto('cuentas-por-liquidar.anticipo_liquidado', 'cuentaBancariaDeReembolsoId');
  return [
    { rol: 'anticipos_por_liquidar', debe: datos.reembolsadoCentavos, haber: 0 },
    lineaDeBanco(datos.cuentaBancariaDeReembolsoId, { haber: datos.reembolsadoCentavos }),
  ];
}

/**
 * Liquidar un anticipo (V-2: los gastos ya bajaron el anticipo al asignarse): lo devuelto entra al banco, lo no liquidado
 * pasa a cuentas por cobrar a empleados o a pérdida, y lo reembolsado sale del banco. La «renta del trabajo» no tiene regla
 * hasta que haya dónde asentar ese sueldo. Si todo se gastó, no hay partida.
 */
export class ReglaDeAnticipoLiquidado implements ReglaDeHecho {
  readonly nombres = ['cuentas-por-liquidar.anticipo_liquidado'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<DatosDeLaLiquidacion>(evento);
    if (laAsientaElContador(evento)) return planDelContador(datos.fecha);
    const lineas = [...lineasDeLoQueSobra(datos), ...lineasDelReembolso(datos)];
    if (lineas.length === 0) return { tipo: 'sin_partida', fechaDelHecho: datos.fecha };
    return {
      tipo: 'partida',
      partida: {
        fechaDelHecho: datos.fecha,
        glosa: glosaDe(`Liquidación del anticipo ${datos.numero}`),
        origen: { modulo: RECURSO_DE_LIQUIDACIONES_DE_ANTICIPOS, documentoId: datos.anticipoId },
        lineas,
      },
    };
  }
}

/** Reabrir un anticipo liquidado: se deshace su liquidación (con el inverso del depósito o del reembolso, se reversa). */
export class ReglaDeAnticipoReabierto implements ReglaDeHecho {
  readonly nombres = ['cuentas-por-liquidar.anticipo_reabierto'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<EventosDominio['cuentas-por-liquidar.anticipo_reabierto']>(evento);
    return {
      tipo: 'cancelacion',
      cancelacion: {
        fechaDelHecho: datos.fecha,
        origen: { modulo: RECURSO_DE_LIQUIDACIONES_DE_ANTICIPOS, documentoId: datos.anticipoId },
        cancelacion: formaSegunBancos(datos.anulacionEnBancos === null ? 'sin_inverso' : datos.anulacionEnBancos),
        motivo: `Anticipo ${datos.numero} reabierto en Cuentas por liquidar`,
      },
    };
  }
}
