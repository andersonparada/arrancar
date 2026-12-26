import type {
  DatosDeBajaDeDocumentoDeCompra,
  DatosDeDocumentoAnulado,
} from '../../../../core/contratos/libro-de-compras.contratos.js';
import { COSTO_ASIGNADO_A_CULTIVOS } from '../costo-dependiente.js';
import { VersionNoSoportada } from '../errores-de-hechos.js';
import { datosDelEvento, type EventoParaRegla, type PlanDeHecho, type ReglaDeHecho } from '../plan-de-hecho.js';
import { RECURSO_DE_DOCUMENTOS_DE_COMPRA } from './libro-de-compras-registrado.js';
import { nombreEnGlosa } from './nombres-en-glosas.js';

const origenDe = (documentoId: string) => ({ modulo: RECURSO_DE_DOCUMENTOS_DE_COMPRA, documentoId });

/**
 * Un documento anulado en el libro (§3.4). Si se anuló por error de captura o porque no es de la empresa, el libro ya
 * decidió: se cancela la partida, o se reversa si su período cerró (sin veto). Si el emisor anuló la FEL, es una
 * reversa con la fecha de la anulación. Si el documento ya se declaró, el IVA de la reversa va a `iva_por_rectificar` (V-5)
 * y, cuando acreditó IVA, se reversa aunque la causa solo pidiera cancelar (`conElIvaDeclarado`).
 */
export class ReglaDeDocumentoAnulado implements ReglaDeHecho {
  readonly nombres = ['libro-de-compras.documento_anulado'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    if (evento.version !== 2) throw new VersionNoSoportada(evento.nombre, evento.version);
    const datos = datosDelEvento<DatosDeDocumentoAnulado>(evento);
    const ajustes = { periodoDeclarado: datos.periodoDeclarado };
    const porElEmisor = datos.causa === 'fel_anulada_por_el_emisor';
    return {
      tipo: 'cancelacion',
      cancelacion: {
        fechaDelHecho: datos.fecha,
        origen: origenDe(datos.documentoId),
        cancelacion: porElEmisor ? { forma: 'reversar', ajustes } : { forma: 'cancelar', sinVeto: true, ajustes },
        motivo: `Documento anulado en el libro de compras (${nombreEnGlosa(datos.causa)})`,
        costoDependiente: COSTO_ASIGNADO_A_CULTIVOS,
      },
    };
  }
}

/** Un documento eliminado del libro «nunca existió»: se cancela su partida; con el período cerrado es veto. */
export class ReglaDeDocumentoEliminado implements ReglaDeHecho {
  readonly nombres = ['libro-de-compras.documento_eliminado'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    if (evento.version !== 2) throw new VersionNoSoportada(evento.nombre, evento.version);
    const datos = datosDelEvento<DatosDeBajaDeDocumentoDeCompra>(evento);
    return {
      tipo: 'cancelacion',
      cancelacion: {
        fechaDelHecho: datos.fecha,
        origen: origenDe(datos.documentoId),
        cancelacion: { forma: 'cancelar', sinVeto: false },
        motivo: 'Documento eliminado del libro de compras',
        costoDependiente: COSTO_ASIGNADO_A_CULTIVOS,
      },
    };
  }
}
