import type { RolDeCuenta } from '../../../../core/contratos/contabilidad.contratos.js';
import { HechoIncompleto } from '../errores-de-hechos.js';
import type { LineaPlanificada, PlanDeHecho } from '../plan-de-hecho.js';

/** Los recursos de Cultivos que son origen de partidas: con ellos se reversa lo que se anula (`<modulo>.<plural>`). */
export const ORIGENES_DE_CULTIVOS = {
  labores: 'cultivos.labores',
  cargos: 'cultivos.cargos-por-depreciacion',
  asignaciones: 'cultivos.asignaciones',
  comprasYaContadas: 'cultivos.compras-ya-contadas',
  repartos: 'cultivos.repartos',
  perdidas: 'cultivos.perdidas',
  ajustesDeDivision: 'cultivos.ajustes-de-division',
  aplicaciones: 'cultivos.aplicaciones',
  cosechas: 'cultivos.cosechas',
  cierres: 'cultivos.cierres',
  plantaciones: 'cultivos.plantaciones',
  ajustesDeRenta: 'cultivos.ajustes-de-renta',
  costosDePlanilla: 'cultivos.costos-de-planilla',
  reclasificacionesDePlanilla: 'cultivos.reclasificaciones-de-planilla',
} as const;

/** A quién se le carga un costo: el ciclo (con su cultivo y su clase) o, si `aBolsa`, la bolsa común de la localidad. */
export interface DestinoDeCosto {
  cultivoId: string | null;
  claseDeCiclo: string | null;
  localidadId: string;
  aBolsa?: boolean;
}

/** Un ciclo de formación capitaliza en `plantaciones_en_formacion`; los demás, en `cultivos_en_proceso` (§9.3). */
export function rolEnProceso(claseDeCiclo: string | null): RolDeCuenta {
  return claseDeCiclo === 'formacion' ? 'plantaciones_en_formacion' : 'cultivos_en_proceso';
}

/** El rol y la llave (el cultivo, o la localidad si es la bolsa) donde se acumula el costo. */
export function cuentaDelDestino(destino: DestinoDeCosto, evento: string): Pick<LineaPlanificada, 'rol' | 'llave'> {
  if (destino.aBolsa) return { rol: 'costos_agricolas_por_distribuir', llave: destino.localidadId };
  if (!destino.cultivoId) throw new HechoIncompleto(evento, 'cultivoId');
  return { rol: rolEnProceso(destino.claseDeCiclo), llave: destino.cultivoId };
}

export type Lado = 'debe' | 'haber';

/** Una línea al Debe; `extra` lleva la llave, la localidad o el tercero. */
export const debe = (
  rol: RolDeCuenta,
  montoCentavos: number,
  extra: Partial<LineaPlanificada> = {},
): LineaPlanificada => ({
  rol,
  debe: montoCentavos,
  haber: 0,
  ...extra,
});

/** Una línea al Haber; `extra` lleva la llave, la localidad o el tercero. */
export const haber = (
  rol: RolDeCuenta,
  montoCentavos: number,
  extra: Partial<LineaPlanificada> = {},
): LineaPlanificada => ({
  rol,
  debe: 0,
  haber: montoCentavos,
  ...extra,
});

/** Una línea con signo: positivo al Debe, negativo al Haber. Sirve para los hechos cuyo monto puede venir negativo. */
export const conSigno = (
  rol: RolDeCuenta,
  centavos: number,
  extra: Partial<LineaPlanificada> = {},
): LineaPlanificada => (centavos >= 0 ? debe(rol, centavos, extra) : haber(rol, -centavos, extra));

/** La línea del costo en el destino (en proceso, en formación o la bolsa), con la localidad como centro de costo. */
export function lineaDelDestino(
  destino: DestinoDeCosto,
  datos: { lado: Lado; montoCentavos: number; evento: string },
): LineaPlanificada {
  const cuenta = cuentaDelDestino(destino, datos.evento);
  const extra = { llave: cuenta.llave, localidadId: destino.localidadId };
  return (datos.lado === 'debe' ? debe : haber)(cuenta.rol, datos.montoCentavos, extra);
}

/**
 * La anulación de un hecho de Cultivos: la partida contraria (la original no se toca) con la fecha del evento, que es la
 * de la reversa en Cultivos y no siempre la del día en que se anuló (cosechas y aplicaciones: la del documento). Si el
 * período está cerrado la fecha pasa al primer día abierto.
 */
export function reversaDeCultivos(datos: {
  fecha: string;
  recurso: string;
  documentoId: string;
  motivo: string;
}): PlanDeHecho {
  const { fecha, recurso, documentoId, motivo } = datos;
  return {
    tipo: 'cancelacion',
    cancelacion: {
      fechaDelHecho: fecha,
      origen: { modulo: recurso, documentoId },
      cancelacion: { forma: 'reversar' },
      motivo,
    },
  };
}
