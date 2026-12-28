import { restoDelMes } from './bonificacion.js';
import type { ContextoDeCalculo } from './contexto.js';
import { centavosDeTexto, numeroDeTexto } from './dinero.js';
import type { TramoDeCalculo } from './entrada.js';
import { aEntero, aTexto, entre, fraccion, menor, por, sumar, CERO, type Fraccion } from './fraccion.js';
import { lineaDe } from './lineas.js';
import type { LineaCalculada } from './salida.js';

const DIAS_DE_LA_BONIFICACION = 30;
const HORAS_SEMANALES_DE_REFERENCIA = 44;

/** La parte de la jornada que cuenta (P-20): completa o proporcional a las horas, según la empresa. */
function factorDeLaJornada(tramo: TramoDeCalculo | undefined, contexto: ContextoDeCalculo): Fraccion {
  const condicion = tramo?.condicion;
  const proporcional = contexto.entrada.configuracion.bonificacionJornadaParcial === 'proporcional';
  if (!proporcional || condicion?.jornada !== 'parcial' || condicion.horasSemanales === null) return fraccion(1);
  return menor(fraccion(1), entre(numeroDeTexto(condicion.horasSemanales), fraccion(HORAS_SEMANALES_DE_REFERENCIA)));
}

/** Lo que un día pone en la bonificación: un día de goce o la parte de un descanso que faltaba. */
export interface DiaConBonificacion {
  fecha: string;
  dias: Fraccion;
}

/** Los días de cada mes, con la primera fecha de ese mes. */
function porMes(lista: readonly DiaConBonificacion[]): { mes: string; primera: string; dias: Fraccion }[] {
  const meses = new Map<string, { mes: string; primera: string; dias: Fraccion }>();
  for (const { fecha, dias } of lista) {
    const mes = fecha.slice(0, 7);
    const actual = meses.get(mes) ?? { mes, primera: fecha, dias: CERO };
    meses.set(mes, { ...actual, dias: sumar(actual.dias, dias) });
  }
  return [...meses.values()];
}

/** Los días como se escriben en la línea: enteros sin decimales. */
const escritos = (dias: Fraccion): string => (dias.num % dias.den === 0n ? String(dias.num / dias.den) : aTexto(dias));

/**
 * La bonificación incentivo de un goce (D22-2): el mensual ÷ 30 por día calendario, una línea por mes con el tope de cada
 * uno. La fecha de la línea dice a qué mes pertenece, para que las demás planillas de ese mes la cuenten.
 * @param aplicado Lo ya pagado de bonificación en cada mes (`AAAA-MM`), en centavos.
 */
export function bonificacionDelGoce(
  contexto: ContextoDeCalculo,
  lista: readonly DiaConBonificacion[],
  aplicado: ReadonlyMap<string, number>,
): LineaCalculada[] {
  const concepto = contexto.conceptoDeSistema('bonificacion_incentivo');
  const valor = contexto.entrada.parametros.bonificacionIncentivoMensual;
  const mensual = centavosDeTexto(valor);
  const diario = entre(mensual, fraccion(DIAS_DE_LA_BONIFICACION));
  const factor = factorDeLaJornada(contexto.entrada.tramos[0], contexto);
  return porMes(lista).flatMap(({ mes, primera, dias }) => {
    const monto = Math.min(
      aEntero(por(por(diario, dias), factor)),
      restoDelMes(aEntero(mensual), aplicado.get(mes) ?? 0),
    );
    if (monto <= 0) return [];
    return lineaDe(concepto, { monto, origen: 'sistema', cantidad: escritos(dias), valor, fecha: primera });
  });
}
