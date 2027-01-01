import '../../../../core/contratos/cuentas-por-cobrar-dinero-guardado.contratos.js';
import type { EventosDominio } from '../../../../core/eventos/bus-eventos.js';
import { datosDelEvento, type EventoParaRegla, type PlanDeHecho, type ReglaDeHecho } from '../plan-de-hecho.js';
import {
  RECURSO_DE_AJUSTES,
  RECURSO_DE_DEPOSITOS,
  RECURSO_DE_ENTRADAS,
  RECURSO_DE_SALIDAS,
} from './dinero-guardado.js';

interface DatosDeLaAnulacion {
  fechaDeAnulacion: string;
  /** La del conteo, en un ajuste. */
  fecha?: string;
  depositoId?: string;
  salidaId?: string;
  entradaId?: string;
  ajusteId?: string;
  /** Solo en un ajuste de conteo. */
  tipo?: EventosDominio['cuentas-por-cobrar.ajuste_de_conteo_anulado']['tipo'];
  anulacionEnBancos?: EventosDominio['cuentas-por-cobrar.deposito_de_efectivo_anulado']['anulacionEnBancos'];
}

const saldoInicialDelMismoMes = ({ tipo, fecha, fechaDeAnulacion }: DatosDeLaAnulacion): boolean =>
  tipo === 'saldo_inicial' && fecha?.slice(0, 7) === fechaDeAnulacion.slice(0, 7);

/** De qué documento es cada anulación del dinero guardado. */
const ANULACIONES = {
  'cuentas-por-cobrar.deposito_de_efectivo_anulado': [RECURSO_DE_DEPOSITOS, 'depositoId', 'Depósito anulado'],
  'cuentas-por-cobrar.salida_de_valores_anulada': [RECURSO_DE_SALIDAS, 'salidaId', 'Salida de dinero anulada'],
  'cuentas-por-cobrar.entrada_de_valores_anulada': [RECURSO_DE_ENTRADAS, 'entradaId', 'Devolución de compra anulada'],
  'cuentas-por-cobrar.ajuste_de_conteo_anulado': [RECURSO_DE_AJUSTES, 'ajusteId', 'Ajuste de conteo anulado'],
} as const;

type Anulacion = keyof typeof ANULACIONES;

/**
 * Partida contraria con la fecha de la anulación. Se cancelan el depósito sin inverso en Bancos, como su nota, y el
 * saldo inicial anulado en el mes del conteo (si no, la apertura mostraría el mal contado y el bueno). Anulado en un
 * mes posterior se reversa: el auxiliar lo sigue contando hasta la anulación, y el mes del conteo no cambia.
 */
export class ReglaDeDineroGuardadoAnulado implements ReglaDeHecho {
  readonly nombres = Object.keys(ANULACIONES) as Anulacion[];

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<DatosDeLaAnulacion>(evento);
    const [modulo, llave, motivo] = ANULACIONES[evento.nombre as Anulacion];
    const seCancela = datos.anulacionEnBancos === 'sin_inverso' || saldoInicialDelMismoMes(datos);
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
