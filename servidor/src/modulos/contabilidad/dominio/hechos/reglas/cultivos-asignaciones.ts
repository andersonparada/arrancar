import '../../../../core/contratos/cultivos.contratos.js';
import type { EventosDominio } from '../../../../core/eventos/bus-eventos.js';
import {
  datosDelEvento,
  type ContextoDeReglas,
  type EventoParaRegla,
  type LineaPlanificada,
  type PlanDeHecho,
  type ReglaDeHecho,
} from '../plan-de-hecho.js';
import { haber, lineaDelDestino, ORIGENES_DE_CULTIVOS, reversaDeCultivos } from './cultivos-comunes.js';
import { glosaDe } from './glosas.js';

type Asignado = EventosDominio['cultivos.costo_asignado'];

/** El gasto que la compra o el movimiento ya llevó: el concepto de la línea del libro o el concepto bancario. */
function gastoDeLaCompra(datos: Asignado): Pick<LineaPlanificada, 'rol' | 'llave'> {
  return datos.origen === 'linea_de_compra'
    ? { rol: 'gasto_por_concepto', llave: datos.conceptoDeGastoId }
    : { rol: 'concepto_bancario', llave: datos.conceptoBancarioId };
}

/**
 * La fecha en que la compra o el movimiento quedó en los libros, o `null` si el sistema no tiene su partida. Una línea del
 * Libro de compras se contabiliza el día de su emisión o, si es anterior al inicio de la contabilidad, el día del inicio;
 * un movimiento de Bancos anterior al inicio no tiene partida.
 */
function fechaDeEfectoDelOrigen(datos: Asignado, contexto: ContextoDeReglas): string | null {
  const { fechaDelOrigen } = datos;
  const { fechaDeInicio } = contexto;
  if (datos.origen === 'linea_de_compra') return fechaDelOrigen < fechaDeInicio ? fechaDeInicio : fechaDelOrigen;
  return fechaDelOrigen < fechaDeInicio ? null : fechaDelOrigen;
}

/**
 * El gasto de la compra quedó reconocido en un ejercicio anterior al de la asignación (esté cerrado o no), o el sistema no
 * tiene su partida: abonarlo al gasto lo deduciría dos veces o dejaría el gasto en negativo, así que el Haber va a
 * `otros_ingresos` (dictamen del 2026-12-21; fijo, no configurable). Se compara el ejercicio de la partida original, no el
 * de la emisión: la factura anterior al inicio que el libro contabilizó en la fecha de inicio sigue yendo al gasto.
 */
function esDeEjercicioAnterior(datos: Asignado, contexto: ContextoDeReglas): boolean {
  const efecto = fechaDeEfectoDelOrigen(datos, contexto);
  if (efecto === null) return true;
  return Number(efecto.slice(0, 4)) < Number(datos.fecha.slice(0, 4));
}

/** Lo que se abona: la base al gasto del concepto y el IVA no acreditable a su rol (sin enlace, al mismo gasto); o todo a otros ingresos. */
function haberDelCosto(datos: Asignado, deOtroEjercicio: boolean): LineaPlanificada[] {
  const { baseCentavos, ivaNoAcreditableCentavos, localidadId } = datos;
  if (deOtroEjercicio) return [haber('otros_ingresos', baseCentavos + ivaNoAcreditableCentavos, { localidadId })];
  const gasto = gastoDeLaCompra(datos);
  return [
    haber(gasto.rol, baseCentavos, { llave: gasto.llave, localidadId }),
    haber('iva_no_acreditable', ivaNoAcreditableCentavos, { localidadId, alternativa: gasto }),
  ];
}

/**
 * Un costo del libro o de Bancos se asignó a un ciclo o a la bolsa: se reclasifica del gasto a «en proceso», «en formación»
 * o a la bolsa. La parte sin IVA va al gasto del concepto y el IVA no acreditable a su propio rol.
 */
export class ReglaDeCostoAsignado implements ReglaDeHecho {
  readonly nombres = ['cultivos.costo_asignado'] as const;

  planear(evento: EventoParaRegla, contexto: ContextoDeReglas): PlanDeHecho {
    const datos = datosDelEvento<Asignado>(evento);
    if (datos.montoCentavos <= 0) return { tipo: 'sin_partida', fechaDelHecho: datos.fecha };
    const deOtroEjercicio = esDeEjercicioAnterior(datos, contexto);
    return {
      tipo: 'partida',
      partida: {
        fechaDelHecho: datos.fecha,
        glosa: glosaDe('Costo asignado a Cultivos'),
        origen: { modulo: ORIGENES_DE_CULTIVOS.asignaciones, documentoId: datos.asignacionId },
        lineas: [
          lineaDelDestino(datos, { lado: 'debe', montoCentavos: datos.montoCentavos, evento: evento.nombre }),
          ...haberDelCosto(datos, deOtroEjercicio),
        ],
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
