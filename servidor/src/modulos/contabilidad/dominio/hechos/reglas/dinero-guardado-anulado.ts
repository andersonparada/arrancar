import '../../../../core/contratos/cuentas-por-cobrar-dinero-guardado.contratos.js';
import type { EventosDominio } from '../../../../core/eventos/bus-eventos.js';
import { datosDelEvento, type EventoParaRegla, type PlanDeHecho, type ReglaDeHecho } from '../plan-de-hecho.js';
import { RECURSO_DE_AJUSTES, RECURSO_DE_DEPOSITOS, RECURSO_DE_SALIDAS } from './dinero-guardado.js';

interface DatosDeLaAnulacion {
  fechaDeAnulacion: string;
  depositoId?: string;
  salidaId?: string;
  ajusteId?: string;
  /** Solo en un ajuste de conteo. */
  tipo?: EventosDominio['cuentas-por-cobrar.ajuste_de_conteo_anulado']['tipo'];
  anulacionEnBancos?: EventosDominio['cuentas-por-cobrar.deposito_de_efectivo_anulado']['anulacionEnBancos'];
}

/** De qué documento es cada anulación del dinero guardado. */
const ANULACIONES = {
  'cuentas-por-cobrar.deposito_de_efectivo_anulado': [RECURSO_DE_DEPOSITOS, 'depositoId', 'Depósito anulado'],
  'cuentas-por-cobrar.salida_de_valores_anulada': [RECURSO_DE_SALIDAS, 'salidaId', 'Salida de dinero anulada'],
  'cuentas-por-cobrar.ajuste_de_conteo_anulado': [RECURSO_DE_AJUSTES, 'ajusteId', 'Ajuste de conteo anulado'],
} as const;

type Anulacion = keyof typeof ANULACIONES;

/**
 * Partida contraria con la fecha de la anulación. Se cancelan el depósito sin inverso en Bancos, como su nota, y el
 * saldo inicial, que con su mes abierto nunca existió (si no, la apertura mostraría el mal contado y el bueno).
 */
export class ReglaDeDineroGuardadoAnulado implements ReglaDeHecho {
  readonly nombres = Object.keys(ANULACIONES) as Anulacion[];

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<DatosDeLaAnulacion>(evento);
    const [modulo, llave, motivo] = ANULACIONES[evento.nombre as Anulacion];
    const seCancela = datos.anulacionEnBancos === 'sin_inverso' || datos.tipo === 'saldo_inicial';
    return {
      tipo: 'cancelacion',
      cancelacion: {
        fechaDelHecho: datos.fechaDeAnulacion,
        origen: { modulo, documentoId: datos[llave]! },
        cancelacion: seCancela ? { forma: 'cancelar', sinVeto: true } : { forma: 'reversar' },
        motivo,
      },
    };
  }
}
