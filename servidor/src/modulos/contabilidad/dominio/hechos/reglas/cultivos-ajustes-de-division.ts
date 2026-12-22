import '../../../../core/contratos/cultivos.contratos.js';
import type { DatosDeAjusteDeDivisionPorVariacion } from '../../../../core/contratos/cultivos.contratos.js';
import { datosDelEvento, type EventoParaRegla, type PlanDeHecho, type ReglaDeHecho } from '../plan-de-hecho.js';
import { debe, haber, lineaDelDestino, ORIGENES_DE_CULTIVOS } from './cultivos-comunes.js';
import { glosaDe } from './glosas.js';

/** Qué ciclo lleva la cuenta «en proceso» del ajuste: el que cede (`a_variacion`) o el que recibe (`desde_variacion`). */
type Lado = 'cede' | 'recibe';

function ciclosDel(datos: DatosDeAjusteDeDivisionPorVariacion, lado: Lado) {
  const recibe = lado === 'recibe';
  return {
    cultivoId: recibe ? datos.cultivoNuevoId : datos.cultivoId,
    claseDeCiclo: recibe ? datos.claseDeCicloNuevo : datos.claseDeCiclo,
    localidadId: datos.localidadId,
  };
}

/**
 * Un ajuste de división que cambió la variación de producción agrícola. Con el monto positivo, `a_variacion` debita la
 * variación y acredita «en proceso» del ciclo que cede; `desde_variacion`, al revés (debita «en proceso» del que recibe).
 * Con el monto negativo, la partida va al revés.
 */
function partidaDelAjuste(
  evento: EventoParaRegla,
  datos: DatosDeAjusteDeDivisionPorVariacion,
  lado: Lado,
): PlanDeHecho {
  const monto = Math.abs(datos.montoCentavos);
  if (monto === 0) return { tipo: 'sin_partida', fechaDelHecho: datos.fecha };
  const enProcesoAlDebe = (lado === 'recibe') === datos.montoCentavos > 0;
  const destino = { lado: enProcesoAlDebe ? ('debe' as const) : ('haber' as const), montoCentavos: monto };
  const variacion = (enProcesoAlDebe ? haber : debe)('variacion_de_produccion_agricola', monto, {
    localidadId: datos.localidadId,
  });
  return {
    tipo: 'partida',
    partida: {
      fechaDelHecho: datos.fecha,
      glosa: glosaDe('Ajuste de división de un ciclo de Cultivos por variación de producción'),
      origen: { modulo: ORIGENES_DE_CULTIVOS.ajustesDeDivision, documentoId: datos.ajusteId },
      lineas: [lineaDelDestino(ciclosDel(datos, lado), { ...destino, evento: evento.nombre }), variacion],
    },
  };
}

/** La parte del recálculo del ciclo nuevo cerrado fue a variación: Debe variación, Haber «en proceso» del ciclo que cede. */
export class ReglaDeAjusteDeDivisionAVariacion implements ReglaDeHecho {
  readonly nombres = ['cultivos.ajuste_de_division_a_variacion'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    return partidaDelAjuste(evento, datosDelEvento<DatosDeAjusteDeDivisionPorVariacion>(evento), 'cede');
  }
}

/** El ciclo nuevo abierto recibió su parte del recálculo: Debe «en proceso» del que recibe, Haber variación. */
export class ReglaDeAjusteDeDivisionDesdeVariacion implements ReglaDeHecho {
  readonly nombres = ['cultivos.ajuste_de_division_desde_variacion'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    return partidaDelAjuste(evento, datosDelEvento<DatosDeAjusteDeDivisionPorVariacion>(evento), 'recibe');
  }
}
