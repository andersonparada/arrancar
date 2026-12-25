import '../../../../core/contratos/cultivos-compras-ya-contadas.contratos.js';
import type { EventosDominio } from '../../../../core/eventos/bus-eventos.js';
import {
  datosDelEvento,
  type ContextoDeReglas,
  type EventoParaRegla,
  type PlanDeHecho,
  type ReglaDeHecho,
} from '../plan-de-hecho.js';
import { debe, haber, ORIGENES_DE_CULTIVOS, reversaDeCultivos } from './cultivos-comunes.js';
import { fechaDeEfectoDeLaCompra } from './fecha-de-efecto-de-la-compra.js';
import { glosaDe } from './glosas.js';
import { RECURSO_DE_DOCUMENTOS_DE_COMPRA } from './libro-de-compras-registrado.js';
import { LLAVE_DE_RECUPERACION } from './recuperacion-de-costos.js';

type Marcada = EventosDominio['cultivos.compra_ya_contada'];

const EVENTO_DE_MARCA_DE_INVENTARIO = 'libro-de-compras.marca_de_inventario_cambiada';
const MOTIVO_DE_COMPRA_EN_LA_APERTURA =
  'La apertura ya trae esta compra y su gasto también está en el saldo inicial: revise que su partida de apertura no la tenga además como gasto.';

/**
 * De qué cuenta sale según dónde quedó la compra: en un ejercicio anterior, a otros ingresos; recogida por la apertura,
 * se compensa sola y no hay partida.
 */
function segunLaCompra(datos: Marcada) {
  const todo = datos.montoCentavos;
  return {
    origen: { modulo: RECURSO_DE_DOCUMENTOS_DE_COMPRA, documentoId: datos.origenDocumentoId },
    cambioPrevio: { evento: EVENTO_DE_MARCA_DE_INVENTARIO, llave: 'lineaId', valor: datos.lineaDeDocumentoId },
    ejercicioAnterior: [haber('otros_ingresos', todo, { llave: LLAVE_DE_RECUPERACION })],
    recogidoPorLaApertura: [haber('apertura_por_regularizar', todo)],
    motivoSiLaRecogioLaApertura: MOTIVO_DE_COMPRA_EN_LA_APERTURA,
  };
}

/**
 * La compra ya estaba en lo gastado antes de empezar (CU-5g): su costo sale del gasto contra la transitoria, sin IVA ni
 * factura de por medio. El contador salda la transitoria contra capital.
 */
function partidaDeLaMarca(datos: Marcada, contexto: ContextoDeReglas): PlanDeHecho {
  const fechaDelHecho = fechaDeEfectoDeLaCompra(datos.fechaDelOrigen, contexto.inicioDeLaEmpresa);
  const { montoCentavos: todo, baseCentavos, ivaNoAcreditableCentavos } = datos;
  const gasto = { rol: 'gasto_por_concepto' as const, llave: datos.conceptoDeGastoId };
  return {
    tipo: 'partida',
    partida: {
      fechaDelHecho,
      glosa: glosaDe(`Compra ${datos.documento} que ya está contada en el saldo inicial`),
      origen: { modulo: ORIGENES_DE_CULTIVOS.comprasYaContadas, documentoId: datos.compraYaContadaId },
      lineas: [
        debe('apertura_por_regularizar', todo),
        haber(gasto.rol, baseCentavos, { llave: gasto.llave }),
        haber('iva_no_acreditable', ivaNoAcreditableCentavos, { alternativa: gasto }),
      ],
      segunElOrigen: segunLaCompra(datos),
      soloSiCambiaDeCuenta: true,
    },
  };
}

export class ReglaDeCompraYaContada implements ReglaDeHecho {
  readonly nombres = ['cultivos.compra_ya_contada'] as const;

  planear(evento: EventoParaRegla, contexto: ContextoDeReglas): PlanDeHecho {
    return partidaDeLaMarca(datosDelEvento<Marcada>(evento), contexto);
  }
}

/** Se deshizo la marca: la partida contraria de la original, con la fecha de la anulación. */
export class ReglaDeCompraYaContadaAnulada implements ReglaDeHecho {
  readonly nombres = ['cultivos.compra_ya_contada_anulada'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<EventosDominio['cultivos.compra_ya_contada_anulada']>(evento);
    return reversaDeCultivos({
      fecha: datos.fecha,
      recurso: ORIGENES_DE_CULTIVOS.comprasYaContadas,
      documentoId: datos.compraYaContadaId,
      motivo: 'Se deshizo la marca de compra ya contada',
    });
  }
}
