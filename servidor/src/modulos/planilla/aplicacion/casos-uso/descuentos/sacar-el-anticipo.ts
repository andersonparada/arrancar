import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { DineroGuardadoDeVentas } from '../../puertos/puertos-del-dinero-guardado.js';
import type { ConsultasDeDescuentos } from '../../puertos/puertos-de-descuentos.js';

export interface DependenciasDeLoGuardado {
  dineroGuardado: DineroGuardadoDeVentas;
  consultas: Pick<ConsultasDeDescuentos, 'nombreDelTrabajador'>;
}

export interface AnticipoDeLoGuardado {
  anticipoDePlanillaId: string;
  trabajadorId: string;
  montoCentavos: number;
}

/** Antes de escribir y de publicar nada: que la cuenta lo tenga y, después, su turno. */
export async function tomarLoGuardado(dinero: DineroGuardadoDeVentas, operador: Operador): Promise<void> {
  await dinero.exigirDisponible(operador);
  await dinero.tomarTurno(operador);
}

/** El anticipo como lo pide la salida: con el nombre de quien recibió. */
export async function anticipoParaLaSalida(
  { consultas }: Pick<DependenciasDeLoGuardado, 'consultas'>,
  { trabajadorId, ...anticipo }: AnticipoDeLoGuardado,
) {
  const nombre = (await consultas.nombreDelTrabajador(trabajadorId)) ?? '';
  return { ...anticipo, entregadoA: nombre.slice(0, 150) };
}

/** Saca del dinero guardado el anticipo recién pagado. Va de último: si no se puede, no queda ni el anticipo. */
export async function sacarElAnticipo(
  dependencias: DependenciasDeLoGuardado,
  operador: Operador,
  anticipo: AnticipoDeLoGuardado & { fecha: string },
): Promise<void> {
  const salida = await anticipoParaLaSalida(dependencias, anticipo);
  await dependencias.dineroGuardado.sacar(operador, { ...salida, fecha: anticipo.fecha });
}

export interface AnticipoQueNoFue {
  anticipoDePlanillaId: string;
  motivo: string;
  /** El anticipo correcto, cuando el dinero salió a otra persona. */
  corregidoEnDescuentoId: string | null | undefined;
}

type DependenciasDeLaAnulacion = {
  dineroGuardado: DineroGuardadoDeVentas;
  consultas: Pick<ConsultasDeDescuentos, 'nombreDelTrabajador' | 'obtener'>;
  reloj: Reloj;
};

async function elCorrecto(dependencias: DependenciasDeLaAnulacion, id: string) {
  const { trabajadorId, montoTotal } = await dependencias.consultas.obtener(id);
  const montoCentavos = aCentavos(montoTotal ?? '0');
  return anticipoParaLaSalida(dependencias, { anticipoDePlanillaId: id, trabajadorId, montoCentavos });
}

/** Un anticipo en efectivo registrado por error: si salió del dinero guardado, su salida se anula o se corrige. */
export async function anularLoDelAnticipo(
  dependencias: DependenciasDeLaAnulacion,
  operador: Operador,
  { anticipoDePlanillaId, motivo, corregidoEnDescuentoId }: AnticipoQueNoFue,
): Promise<void> {
  const fecha = await dependencias.reloj.hoy(operador);
  const corregido = corregidoEnDescuentoId ? await elCorrecto(dependencias, corregidoEnDescuentoId) : null;
  const anulado = { anticipoDePlanillaId, motivo, fecha, ...(corregido && { corregido }) };
  await dependencias.dineroGuardado.pagoAnulado(operador, anulado);
}
