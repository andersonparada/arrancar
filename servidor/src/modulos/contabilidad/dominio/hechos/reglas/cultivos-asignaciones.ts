import '../../../../core/contratos/cultivos.contratos.js';
import type { EventosDominio } from '../../../../core/eventos/bus-eventos.js';
import {
  datosDelEvento,
  type EventoParaRegla,
  type LineaPlanificada,
  type OrigenDePartida,
  type PartidaPlanificada,
  type PlanDeHecho,
  type ReglaDeHecho,
} from '../plan-de-hecho.js';
import { haber, lineaDelDestino, ORIGENES_DE_CULTIVOS, reversaDeCultivos } from './cultivos-comunes.js';
import { glosaDe } from './glosas.js';
import { RECURSO_DE_MOVIMIENTOS_DE_BANCOS } from './bancos-movimientos.js';
import { RECURSO_DE_DOCUMENTOS_DE_COMPRA } from './libro-de-compras-registrado.js';
import { LLAVE_DE_RECUPERACION } from './recuperacion-de-costos.js';

type Asignado = EventosDominio['cultivos.costo_asignado'];

/** El gasto que la compra o el movimiento ya llevó: el concepto de la línea del libro o el concepto bancario. */
function gastoDeLaCompra(datos: Asignado): Pick<LineaPlanificada, 'rol' | 'llave'> {
  return datos.origen === 'linea_de_compra'
    ? { rol: 'gasto_por_concepto', llave: datos.conceptoDeGastoId }
    : { rol: 'concepto_bancario', llave: datos.conceptoBancarioId };
}

/** El recurso de la partida del documento de donde viene el costo: el del Libro de compras o el del movimiento de Bancos. */
const origenDelCosto = (datos: Asignado): OrigenDePartida => ({
  modulo: datos.origen === 'linea_de_compra' ? RECURSO_DE_DOCUMENTOS_DE_COMPRA : RECURSO_DE_MOVIMIENTOS_DE_BANCOS,
  documentoId: datos.origenDocumentoId,
});

/**
 * El Haber en el mismo ejercicio: la base al gasto del concepto (o al bancario) y el IVA no acreditable a su rol. Sin
 * localidad: el Libro de compras y Bancos cargan esas cuentas sin ella, y abonarlas con la del ciclo dejaría la finca en
 * negativo y de más al grupo sin localidad en un reporte por localidad.
 */
function haberDelGasto(datos: Asignado): LineaPlanificada[] {
  const { baseCentavos, ivaNoAcreditableCentavos } = datos;
  const gasto = gastoDeLaCompra(datos);
  return [
    haber(gasto.rol, baseCentavos, { llave: gasto.llave }),
    haber('iva_no_acreditable', ivaNoAcreditableCentavos, { alternativa: gasto }),
  ];
}

/**
 * De qué cuenta sale lo asignado según dónde quedó el documento de origen (dictamen del 2026-12-21; fijo, no configurable;
 * lo decide el procesador con la partida real del origen, nunca con las fechas). Si su partida es del mismo ejercicio que
 * la asignación, al gasto del concepto; si es de un ejercicio anterior (esté cerrado o no), todo a `otros_ingresos`; si la
 * apertura lo recogió, todo a `apertura_por_regularizar` (el contador la reclasifica según dónde dejó el débito).
 */
function haberDelCosto(datos: Asignado): Pick<PartidaPlanificada, 'lineas' | 'segunElOrigen'> {
  const { baseCentavos, ivaNoAcreditableCentavos, localidadId } = datos;
  const todo = baseCentavos + ivaNoAcreditableCentavos;
  return {
    lineas: haberDelGasto(datos),
    segunElOrigen: {
      origen: origenDelCosto(datos),
      ejercicioAnterior: [haber('otros_ingresos', todo, { llave: LLAVE_DE_RECUPERACION, localidadId })],
      recogidoPorLaApertura: [haber('apertura_por_regularizar', todo, { localidadId })],
    },
  };
}

/**
 * Un costo del libro o de Bancos se asignó a un ciclo o a la bolsa: se reclasifica del gasto a «en proceso», «en formación»
 * o a la bolsa. La parte sin IVA va al gasto del concepto y el IVA no acreditable a su propio rol.
 */
export class ReglaDeCostoAsignado implements ReglaDeHecho {
  readonly nombres = ['cultivos.costo_asignado'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<Asignado>(evento);
    if (datos.montoCentavos <= 0) return { tipo: 'sin_partida', fechaDelHecho: datos.fecha };
    const { lineas, segunElOrigen } = haberDelCosto(datos);
    return {
      tipo: 'partida',
      partida: {
        fechaDelHecho: datos.fecha,
        glosa: glosaDe('Costo asignado a Cultivos'),
        origen: { modulo: ORIGENES_DE_CULTIVOS.asignaciones, documentoId: datos.asignacionId },
        lineas: [
          lineaDelDestino(datos, { lado: 'debe', montoCentavos: datos.montoCentavos, evento: evento.nombre }),
          ...lineas,
        ],
        segunElOrigen,
      },
    };
  }
}

/** Se anuló la asignación: la partida contraria con la fecha de la anulación, tal como se contabilizó. */
export class ReglaDeAsignacionAnulada implements ReglaDeHecho {
  readonly nombres = ['cultivos.asignacion_anulada'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<Asignado>(evento);
    return reversaDeCultivos({
      fecha: datos.fecha,
      recurso: ORIGENES_DE_CULTIVOS.asignaciones,
      documentoId: datos.asignacionId,
      motivo: 'Asignación de costo a Cultivos anulada',
    });
  }
}
