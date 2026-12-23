import type { ImpuestoRetenido, RetencionRecibida } from '../../servicios/retenciones.api';
import { mesesDe, type MesesDeRetencion, type ReglasDelMes } from './mes-de-la-retencion';

/** Lo que responde el servidor cuando el mes que toca está declarado (`periodo_de_aplicacion_declarado`). */
export interface MesDeclarado {
  razon: 'elegir' | 'reabrir';
  retenciones: {
    retencionId: string;
    mesDeLaFactura: string | null;
    mesDeLaConstancia: string;
    mesDeLaRegla: string;
  }[];
  declarados: { periodo: string; bloquea: boolean }[];
}

/** `regla` es «cada una en el mes que le corresponde», cuando no coincide con ninguna de las otras dos. */
export type EleccionDelMes = 'factura' | 'constancia' | 'regla' | 'otro';

/** Lo que la ventana de la constancia sabe sobre el mes en que se restará. */
export interface EstadoDelMes {
  impuesto: ImpuestoRetenido;
  retenciones: RetencionRecibida[];
  fecha: string;
  eleccion: EleccionDelMes | null;
  /** `AAAA-MM`, al escoger otro mes. */
  periodo: string;
  motivoDelPeriodo: string;
  declarado: MesDeclarado | null;
  reglas: ReglasDelMes;
}

/** El mes de cada retención en cada salida posible; `null` si esa salida no existe. */
export interface Planes {
  factura: string[] | null;
  constancia: string[];
  regla: string[] | null;
}

/** Los meses de cada retención: los que dijo el servidor si los dijo, o los calculados con la fecha escrita. */
export function filasDelMes(estado: EstadoDelMes): MesesDeRetencion[] | null {
  if (!estado.fecha) return null;
  return estado.retenciones.map((retencion) => {
    const calculadas = mesesDe(retencion, estado.fecha, estado.reglas);
    const delServidor = estado.declarado?.retenciones.find((fila) => fila.retencionId === retencion.id);
    if (!delServidor) return calculadas;
    const { mesDeLaFactura, mesDeLaConstancia, mesDeLaRegla } = delServidor;
    return { retencion, deLaFactura: mesDeLaFactura, deLaConstancia: mesDeLaConstancia, deLaRegla: mesDeLaRegla };
  });
}

const completos = (meses: (string | null)[]): string[] | null =>
  meses.every((mes): mes is string => mes !== null) ? (meses as string[]) : null;

export const planesDe = (filas: readonly MesesDeRetencion[]): Planes => ({
  factura: completos(filas.map((fila) => fila.deLaFactura)),
  constancia: filas.map((fila) => fila.deLaConstancia),
  regla: completos(filas.map((fila) => fila.deLaRegla)),
});

export const mismoPlan = (uno: string[] | null, otro: string[] | null): boolean =>
  uno !== null && otro !== null && uno.join() === otro.join();

/** La salida que coincide con la regla, para marcarla mientras el usuario no cambie nada. */
export function salidaDeLaRegla(planes: Planes): EleccionDelMes | null {
  if (!planes.regla) return null;
  if (mismoPlan(planes.factura, planes.regla)) return 'factura';
  return mismoPlan(planes.constancia, planes.regla) ? 'constancia' : 'regla';
}

/** La marcada: con un mes declarado, ninguna hasta que el usuario escoja. */
export const marcadaDe = (estado: EstadoDelMes, planes: Planes): EleccionDelMes | null =>
  estado.eleccion ?? (estado.declarado ? null : salidaDeLaRegla(planes));

/** Las salidas distintas que se ofrecen como opciones («otro mes» va aparte). */
export function salidasPosibles(estado: EstadoDelMes, planes: Planes): ('factura' | 'constancia' | 'regla')[] {
  const salidas: ('factura' | 'constancia' | 'regla')[] = planes.factura ? ['factura'] : [];
  if (!mismoPlan(planes.factura, planes.constancia)) salidas.push('constancia');
  if (!estado.declarado && salidaDeLaRegla(planes) === 'regla') salidas.push('regla');
  return salidas;
}

/** El mes de cada retención con lo que está marcado; `null` si todavía no se sabe. */
export function destinosDe(estado: EstadoDelMes, planes: Planes): string[] | null {
  const marcada = marcadaDe(estado, planes);
  if (marcada === null) return null;
  if (marcada !== 'otro') return planes[marcada];
  return estado.periodo ? planes.constancia.map(() => `${estado.periodo}-01`) : null;
}

/** Hay que decir por qué cuando algún mes no es el de la regla (o no se sabe cuál es). */
export function motivoDelDestino(destinos: string[] | null, planes: Planes) {
  if (!destinos) return { visible: false, obligatorio: false };
  const obligatorio = planes.regla !== null && !mismoPlan(destinos, planes.regla);
  return { visible: obligatorio || planes.regla === null, obligatorio };
}
