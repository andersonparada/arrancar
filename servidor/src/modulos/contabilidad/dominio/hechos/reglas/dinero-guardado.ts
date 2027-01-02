import '../../../../core/contratos/cuentas-por-cobrar-dinero-guardado.contratos.js';
import type {
  AjusteDeConteoEnEvento,
  DepositoDeEfectivoEnEvento,
  EntradaDeValoresEnEvento,
  SalidaDeValoresEnEvento,
} from '../../../../core/contratos/cuentas-por-cobrar-dinero-guardado.contratos.js';
import type { RolDeCuenta } from '../../../../core/contratos/contabilidad.contratos.js';
import {
  datosDelEvento,
  type ContextoDeReglas,
  type EventoParaRegla,
  type LineaPlanificada,
  type OrigenDePartida,
  type PlanDeHecho,
  type ReglaDeHecho,
} from '../plan-de-hecho.js';
import { lineaDeBanco, type LineaSinMonto } from './ayudas-de-reglas.js';
import { glosaDe } from './glosas.js';
import { planSinRegla } from './ventas-sin-regla.js';

export const RECURSO_DE_DEPOSITOS = 'cuentas-por-cobrar.depositos-de-efectivo';
export const RECURSO_DE_SALIDAS = 'cuentas-por-cobrar.salidas-de-valores';
export const RECURSO_DE_AJUSTES = 'cuentas-por-cobrar.ajustes-de-conteo';
export const RECURSO_DE_ENTRADAS = 'cuentas-por-cobrar.entradas-de-valores';

const GUARDADO = { rol: 'valores_por_depositar' } as const;
const FALTANTE = { rol: 'faltantes_de_caja', alternativa: { rol: 'perdidas_no_deducibles' } } as const;
const SOBRANTE = { rol: 'sobrantes_de_caja', alternativa: { rol: 'otros_ingresos' } } as const;

const alDebe = (linea: LineaSinMonto, monto: number): LineaPlanificada => ({ ...linea, debe: monto, haber: 0 });
const alHaber = (linea: LineaSinMonto, monto: number): LineaPlanificada => ({ ...linea, debe: 0, haber: monto });

interface PorAsentar {
  fecha: string;
  glosa: string;
  origen: OrigenDePartida;
  lineas: LineaPlanificada[];
}

/** La partida del dinero guardado; si las dos líneas caen en la misma cuenta, no hay partida ni error. */
const partida = ({ fecha, glosa, origen, lineas }: PorAsentar): PlanDeHecho => ({
  tipo: 'partida',
  partida: { fechaDelHecho: fecha, glosa: glosaDe(glosa), origen, lineas, soloSiCambiaDeCuenta: true },
});

/** Lo depositado y lo que faltó contra el dinero guardado y lo que sobró. */
export class ReglaDeDepositoRegistrado implements ReglaDeHecho {
  readonly nombres = ['cuentas-por-cobrar.deposito_de_efectivo_registrado'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<DepositoDeEfectivoEnEvento>(evento);
    return partida({
      fecha: datos.fecha,
      glosa: 'Depósito del dinero guardado',
      origen: { modulo: RECURSO_DE_DEPOSITOS, documentoId: datos.depositoId },
      lineas: [
        lineaDeBanco(datos.cuentaBancariaId, { debe: datos.montoDepositadoCentavos }),
        alDebe(FALTANTE, datos.faltanteCentavos),
        alHaber(GUARDADO, datos.totalCentavos),
        alHaber(SOBRANTE, datos.sobranteCentavos),
      ],
    });
  }
}

/** La cuenta del destino de la salida; `null` si es del dueño y la empresa no dice qué tipo de persona es. */
function cuentaDelDestino(datos: SalidaDeValoresEnEvento, { tipoDePersona }: ContextoDeReglas): LineaSinMonto | null {
  if (datos.destino === 'gasto') {
    const alternativa = { rol: 'perdidas_no_deducibles' as const };
    return { rol: 'gastos_del_dinero_guardado', llave: datos.conceptoId, alternativa };
  }
  if (datos.destino === 'dueno') {
    if (!tipoDePersona) return null;
    return { rol: tipoDePersona === 'juridica' ? 'cuentas_por_cobrar_a_socios' : 'retiros_del_propietario' };
  }
  const fijos: Record<'banco' | 'planilla' | 'proveedor' | 'compra' | 'otro', RolDeCuenta> = {
    banco: 'banco_sin_modulo',
    planilla: 'caja_general_de_planilla',
    // La partida del pago acredita la misma cuenta: queda en cero el mismo día.
    proveedor: 'efectivo_para_pagos',
    // El pago de la factura ya debitó Proveedores contra la misma cuenta puente: queda en cero (LC-DP-9).
    compra: 'salidas_por_clasificar',
    otro: 'salidas_por_clasificar',
  };
  return { rol: fijos[datos.destino] };
}

const SIN_TIPO_DE_PERSONA = 'La empresa no dice si es persona individual o jurídica.';

export class ReglaDeSalidaRegistrada implements ReglaDeHecho {
  readonly nombres = ['cuentas-por-cobrar.salida_de_valores_registrada'] as const;

  planear(evento: EventoParaRegla, contexto: ContextoDeReglas): PlanDeHecho {
    const datos = datosDelEvento<SalidaDeValoresEnEvento>(evento);
    const destino = cuentaDelDestino(datos, contexto);
    if (!destino) return planSinRegla(evento, { porQue: SIN_TIPO_DE_PERSONA });
    return partida({
      fecha: datos.fecha,
      glosa: 'Salida del dinero guardado',
      origen: { modulo: RECURSO_DE_SALIDAS, documentoId: datos.salidaId },
      lineas: [alDebe(destino, datos.efectivoCentavos), alHaber(GUARDADO, datos.efectivoCentavos)],
    });
  }
}

/** Lo que un proveedor devolvió en efectivo de una compra ya pagada vuelve a estar guardado. */
export class ReglaDeEntradaRegistrada implements ReglaDeHecho {
  readonly nombres = ['cuentas-por-cobrar.entrada_de_valores_registrada'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<EntradaDeValoresEnEvento>(evento);
    const puente = { rol: 'salidas_por_clasificar' as const };
    return partida({
      fecha: datos.fecha,
      glosa: 'Devolución en efectivo de una compra',
      origen: { modulo: RECURSO_DE_ENTRADAS, documentoId: datos.entradaId },
      lineas: [alDebe(GUARDADO, datos.efectivoCentavos), alHaber(puente, datos.efectivoCentavos)],
    });
  }
}

/** La línea que entra y la que sale por cada tipo de ajuste; `null` si falta saber el tipo de persona. */
function lineasDelAjuste(
  { tipo, montoCentavos }: AjusteDeConteoEnEvento,
  { tipoDePersona }: ContextoDeReglas,
): LineaPlanificada[] | null {
  if (tipo === 'faltante') return [alDebe(FALTANTE, montoCentavos), alHaber(GUARDADO, montoCentavos)];
  const contra = (linea: LineaSinMonto) => [alDebe(GUARDADO, montoCentavos), alHaber(linea, montoCentavos)];
  if (tipo === 'sobrante') return contra(SOBRANTE);
  if (tipo === 'saldo_inicial') return contra({ rol: 'puente_de_apertura' });
  if (!tipoDePersona) return null;
  return contra({ rol: tipoDePersona === 'juridica' ? 'cuentas_por_pagar_a_socios' : 'aportes_del_propietario' });
}

/**
 * El `saldo_inicial` contado en el mes en que empieza la contabilidad es un saldo que ya existía: va con la fecha de
 * inicio y los estados lo leen como apertura. Uno de un mes posterior queda con la suya, para que lo revise el contador.
 */
function fechaYGlosa({ tipo, fecha }: AjusteDeConteoEnEvento, { fechaDeInicio }: ContextoDeReglas) {
  const alIniciar =
    tipo === 'saldo_inicial' && fecha >= fechaDeInicio && fecha.slice(0, 7) === fechaDeInicio.slice(0, 7);
  if (!alIniciar) return { fecha, glosa: 'Ajuste del conteo del dinero guardado' };
  return { fecha: fechaDeInicio, glosa: 'Efectivo contado al iniciar la contabilidad' };
}

export class ReglaDeAjusteDeConteoRegistrado implements ReglaDeHecho {
  readonly nombres = ['cuentas-por-cobrar.ajuste_de_conteo_registrado'] as const;

  planear(evento: EventoParaRegla, contexto: ContextoDeReglas): PlanDeHecho {
    const datos = datosDelEvento<AjusteDeConteoEnEvento>(evento);
    const lineas = lineasDelAjuste(datos, contexto);
    if (!lineas) return planSinRegla(evento, { porQue: SIN_TIPO_DE_PERSONA });
    return partida({
      ...fechaYGlosa(datos, contexto),
      origen: { modulo: RECURSO_DE_AJUSTES, documentoId: datos.ajusteId },
      lineas,
    });
  }
}
