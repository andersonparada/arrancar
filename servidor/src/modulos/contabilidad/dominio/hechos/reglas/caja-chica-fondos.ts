import '../../../../core/contratos/caja-chica.contratos.js';
import type { EventosDominio } from '../../../../core/eventos/bus-eventos.js';
import { HechoIncompleto } from '../errores-de-hechos.js';
import { datosDelEvento, type EventoParaRegla, type PlanDeHecho, type ReglaDeHecho } from '../plan-de-hecho.js';
import { formaSegunBancos, lineaDeBanco } from './ayudas-de-reglas.js';
import { glosaDe } from './glosas.js';

export const RECURSO_DE_APERTURAS_DE_FONDO = 'caja-chica.aperturas-de-fondo';
export const RECURSO_DE_CAMBIOS_DE_MONTO = 'caja-chica.cambios-de-monto';
export const RECURSO_DE_CIERRES_DE_FONDO = 'caja-chica.cierres-de-fondo';

/** Abrir un fondo: el efectivo sale del banco y queda a cargo del custodio, en la cuenta de Caja chica del fondo. */
export class ReglaDeFondoAbierto implements ReglaDeHecho {
  readonly nombres = ['caja-chica.fondo_abierto'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<EventosDominio['caja-chica.fondo_abierto']>(evento);
    if (datos.montoCentavos <= 0) return { tipo: 'sin_partida', fechaDelHecho: datos.fecha };
    const monto = datos.montoCentavos;
    return {
      tipo: 'partida',
      partida: {
        fechaDelHecho: datos.fecha,
        glosa: glosaDe(`Apertura del fondo de caja chica ${datos.nombre} (${datos.custodio})`),
        origen: { modulo: RECURSO_DE_APERTURAS_DE_FONDO, documentoId: datos.fondoId },
        lineas: [
          { rol: 'caja_chica', llave: datos.fondoId, debe: monto, haber: 0 },
          lineaDeBanco(datos.cuentaBancariaId, { haber: monto }),
        ],
      },
    };
  }
}

/** Aumentar el fondo (sale del banco) o disminuirlo (el custodio deposita): mueve Caja chica contra el banco. */
export class ReglaDeMontoDelFondoCambiado implements ReglaDeHecho {
  readonly nombres = ['caja-chica.monto_del_fondo_cambiado'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<EventosDominio['caja-chica.monto_del_fondo_cambiado']>(evento);
    if (datos.montoCentavos <= 0) return { tipo: 'sin_partida', fechaDelHecho: datos.fecha };
    const monto = datos.montoCentavos;
    const aumenta = datos.tipo === 'aumento';
    return {
      tipo: 'partida',
      partida: {
        fechaDelHecho: datos.fecha,
        glosa: glosaDe(aumenta ? 'Aumento del fondo de caja chica' : 'Disminución del fondo de caja chica'),
        origen: { modulo: RECURSO_DE_CAMBIOS_DE_MONTO, documentoId: datos.cambioId },
        lineas: [
          { rol: 'caja_chica', llave: datos.fondoId, debe: aumenta ? monto : 0, haber: aumenta ? 0 : monto },
          lineaDeBanco(datos.cuentaBancariaId, aumenta ? { haber: monto } : { debe: monto }),
        ],
      },
    };
  }
}

/** Anular la apertura o un aumento: sin inverso en Bancos se cancela (o veto si cerró); con inverso, se reversa. */
export class ReglaDeCambioDeMontoAnulado implements ReglaDeHecho {
  readonly nombres = ['caja-chica.cambio_de_monto_anulado'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<EventosDominio['caja-chica.cambio_de_monto_anulado']>(evento);
    const esApertura = datos.tipo === 'apertura';
    return {
      tipo: 'cancelacion',
      cancelacion: {
        fechaDelHecho: datos.fecha,
        origen: {
          modulo: esApertura ? RECURSO_DE_APERTURAS_DE_FONDO : RECURSO_DE_CAMBIOS_DE_MONTO,
          documentoId: esApertura ? datos.fondoId : datos.cambioId,
        },
        cancelacion: formaSegunBancos(datos.anulacionEnBancos),
        motivo: esApertura ? 'Apertura del fondo anulada en Caja chica' : 'Aumento del fondo anulado en Caja chica',
      },
    };
  }
}

/**
 * Cerrar el fondo: el efectivo que el custodio depositó vuelve al banco. Lo pendiente de reponer se liquida en una
 * reposición compensada que no mueve efectivo: el gasto ya salió de Caja chica al asignarse cada comprobante, así que no
 * lleva partida (el depósito deja la cuenta del fondo en cero).
 */
export class ReglaDeFondoCerrado implements ReglaDeHecho {
  readonly nombres = ['caja-chica.fondo_cerrado'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<EventosDominio['caja-chica.fondo_cerrado']>(evento);
    if (datos.depositoCentavos <= 0) return { tipo: 'sin_partida', fechaDelHecho: datos.fecha };
    if (!datos.cuentaBancariaId) throw new HechoIncompleto('caja-chica.fondo_cerrado', 'cuentaBancariaId');
    const monto = datos.depositoCentavos;
    return {
      tipo: 'partida',
      partida: {
        fechaDelHecho: datos.fecha,
        glosa: glosaDe(`Cierre del fondo de caja chica: ${datos.motivo}`),
        origen: { modulo: RECURSO_DE_CIERRES_DE_FONDO, documentoId: datos.fondoId },
        lineas: [
          lineaDeBanco(datos.cuentaBancariaId, { debe: monto }),
          { rol: 'caja_chica', llave: datos.fondoId, debe: 0, haber: monto },
        ],
      },
    };
  }
}

/** Cambiar al custodio, o resolver un documento anulado por su emisor, no mueve efectivo: queda «sin partida». */
export class ReglaDeCajaChicaSinPartida implements ReglaDeHecho {
  readonly nombres = ['caja-chica.custodio_cambiado', 'caja-chica.documento_anulado_resuelto'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<{ fecha: string }>(evento);
    return { tipo: 'sin_partida', fechaDelHecho: datos.fecha };
  }
}
