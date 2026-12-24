import '../../../../core/contratos/cuentas-por-pagar.contratos.js';
import type { RolDeCuenta } from '../../../../core/contratos/contabilidad.contratos.js';
import type { EventosDominio } from '../../../../core/eventos/bus-eventos.js';
import {
  datosDelEvento,
  type EventoParaRegla,
  type LineaPlanificada,
  type PlanDeHecho,
  type ReglaDeHecho,
} from '../plan-de-hecho.js';
import { glosaDe, numeroDeDocumento } from './glosas.js';
import { nombreEnGlosa } from './nombres-en-glosas.js';

export const RECURSO_DE_AJUSTES = 'cuentas-por-pagar.ajustes';

type Efecto = EventosDominio['cuentas-por-pagar.ajuste_registrado']['efecto'];

const CUENTA_DEL_EFECTO: Record<Exclude<Efecto, 'ingreso'>, RolDeCuenta> = {
  perdida: 'perdidas_no_deducibles',
  transitoria: 'saldos_por_regularizar',
};

/** Pérdida y transitoria: Debe a esa cuenta, Haber a Proveedores. Ingreso (diferencia de centavos): al revés. */
function lineasDelAjuste(datos: EventosDominio['cuentas-por-pagar.ajuste_registrado']): LineaPlanificada[] {
  const monto = datos.montoEnQuetzalesCentavos;
  const proveedor = { rol: 'proveedores' as const, proveedorId: datos.proveedorId };
  if (datos.efecto === 'ingreso') {
    return [
      { ...proveedor, debe: monto, haber: 0 },
      { rol: 'otros_ingresos', debe: 0, haber: monto },
    ];
  }
  return [
    { rol: CUENTA_DEL_EFECTO[datos.efecto], debe: monto, haber: 0 },
    { ...proveedor, debe: 0, haber: monto },
  ];
}

/** Dar de baja o trasladar parte del saldo de una nota de crédito (§7): el `efecto` dice a qué cuenta va. */
export class ReglaDeAjusteRegistrado implements ReglaDeHecho {
  readonly nombres = ['cuentas-por-pagar.ajuste_registrado'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<EventosDominio['cuentas-por-pagar.ajuste_registrado']>(evento);
    if (datos.montoEnQuetzalesCentavos <= 0) return { tipo: 'sin_partida', fechaDelHecho: datos.fecha };
    return {
      tipo: 'partida',
      partida: {
        fechaDelHecho: datos.fecha,
        glosa: glosaDe(
          `Ajuste de la nota ${numeroDeDocumento(datos.serie, datos.numero)} (${nombreEnGlosa(datos.causa)})`,
        ),
        origen: { modulo: RECURSO_DE_AJUSTES, documentoId: datos.ajusteId },
        lineas: lineasDelAjuste(datos),
      },
    };
  }
}

/** Anular un ajuste: se reversa con la fecha de la anulación. */
export class ReglaDeAjusteAnulado implements ReglaDeHecho {
  readonly nombres = ['cuentas-por-pagar.ajuste_anulado'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<EventosDominio['cuentas-por-pagar.ajuste_anulado']>(evento);
    return {
      tipo: 'cancelacion',
      cancelacion: {
        fechaDelHecho: datos.fecha,
        origen: { modulo: RECURSO_DE_AJUSTES, documentoId: datos.ajusteId },
        cancelacion: { forma: 'reversar' },
        motivo: 'Ajuste anulado en Cuentas por pagar',
      },
    };
  }
}
