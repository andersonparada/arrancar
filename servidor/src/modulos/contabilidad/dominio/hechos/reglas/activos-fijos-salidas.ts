import '../../../../core/contratos/activos-fijos-puente.contratos.js';
import type { EventosDominio } from '../../../../core/eventos/bus-eventos.js';
import { datosDelEvento, type EventoParaRegla, type PlanDeHecho, type ReglaDeHecho } from '../plan-de-hecho.js';
import { origenDeLaCompra, partidaDeSalida, partidaDeVuelta } from './activos-fijos-clasificacion.js';
import { glosaDe } from './glosas.js';

/**
 * Se descartó una línea: su costo sale de la puente a gasto, a ajustes o a la transitoria. Es accesoria de la compra: no
 * es su alta ni detiene su anulación. Una nota sin marca nunca estuvo en la puente.
 */
export class ReglaDeLineaDescartada implements ReglaDeHecho {
  readonly nombres = ['activos-fijos.linea_descartada'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<EventosDominio['activos-fijos.linea_descartada']>(evento);
    if (!datos.enPuente) return { tipo: 'sin_partida', fechaDelHecho: datos.fecha };
    const salida = partidaDeSalida({
      compra: datos,
      fecha: datos.fecha,
      glosa: glosaDe('Compra de activo descartada'),
      concepto: datos.conceptoDeGastoId,
      aSaldosIniciales: datos.causa === 'saldos_iniciales',
      momento: datos.descartadaEn,
      clave: datos.descarteId,
      vuelta: { evento: 'activos-fijos.linea_devuelta', llave: 'descarteId', valor: datos.descarteId },
    });
    return { tipo: 'partida', partida: { ...salida, origen: origenDeLaCompra(datos), accesoria: true } };
  }
}

/** Se devolvió a la bandeja una línea descartada: se deshace la salida que tuvo. */
export class ReglaDeLineaDevuelta implements ReglaDeHecho {
  readonly nombres = ['activos-fijos.linea_devuelta'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<EventosDominio['activos-fijos.linea_devuelta']>(evento);
    if (!datos.enPuente) return { tipo: 'sin_partida', fechaDelHecho: datos.fecha };
    const vuelta = partidaDeVuelta({
      compra: datos,
      fecha: datos.fecha,
      glosa: glosaDe('Compra de activo devuelta a la bandeja'),
      clave: datos.descarteId,
      salida: { evento: 'activos-fijos.linea_descartada', llave: 'descarteId', valor: datos.descarteId },
      origen: origenDeLaCompra(datos),
    });
    return { tipo: 'partida', partida: { ...vuelta, accesoria: true } };
  }
}

/** El concepto completado no lleva partida propia: la asienta la salida que lo esperaba. */
export class ReglaDeConceptoCompletado implements ReglaDeHecho {
  readonly nombres = ['activos-fijos.concepto_de_gasto_completado'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<EventosDominio['activos-fijos.concepto_de_gasto_completado']>(evento);
    return { tipo: 'sin_partida', fechaDelHecho: datos.fecha, reprocesar: datos.salida };
  }
}
