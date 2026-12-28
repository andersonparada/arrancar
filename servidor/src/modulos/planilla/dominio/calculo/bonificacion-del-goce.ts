import { restoDelMes } from './bonificacion.js';
import type { ContextoDeCalculo } from './contexto.js';
import { centavosDeTexto, numeroDeTexto } from './dinero.js';
import type { TramoDeCalculo } from './entrada.js';
import { aEntero, entre, fraccion, menor, por, type Fraccion } from './fraccion.js';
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

/** Los días del goce de cada mes, con la primera fecha de goce de ese mes. */
function porMes(fechas: readonly string[]): { mes: string; primera: string; dias: number }[] {
  const meses = new Map<string, { mes: string; primera: string; dias: number }>();
  for (const fecha of fechas) {
    const mes = fecha.slice(0, 7);
    const actual = meses.get(mes) ?? { mes, primera: fecha, dias: 0 };
    meses.set(mes, { ...actual, dias: actual.dias + 1 });
  }
  return [...meses.values()];
}

/**
 * La bonificación incentivo de un goce (D22-2): el mensual ÷ 30 por día calendario, una línea por mes con el tope de cada
 * uno. La fecha de la línea dice a qué mes pertenece, para que las demás planillas de ese mes la cuenten.
 * @param aplicado Lo ya pagado de bonificación en cada mes (`AAAA-MM`), en centavos.
 */
export function bonificacionDelGoce(
  contexto: ContextoDeCalculo,
  fechas: readonly string[],
  aplicado: ReadonlyMap<string, number>,
): LineaCalculada[] {
  const concepto = contexto.conceptoDeSistema('bonificacion_incentivo');
  const valor = contexto.entrada.parametros.bonificacionIncentivoMensual;
  const mensual = centavosDeTexto(valor);
  const diario = entre(mensual, fraccion(DIAS_DE_LA_BONIFICACION));
  const factor = factorDeLaJornada(contexto.entrada.tramos[0], contexto);
  return porMes(fechas).flatMap(({ mes, primera, dias }) => {
    const monto = Math.min(
      aEntero(por(por(diario, fraccion(dias)), factor)),
      restoDelMes(aEntero(mensual), aplicado.get(mes) ?? 0),
    );
    if (monto <= 0) return [];
    return lineaDe(concepto, { monto, origen: 'sistema', cantidad: String(dias), valor, fecha: primera });
  });
}
