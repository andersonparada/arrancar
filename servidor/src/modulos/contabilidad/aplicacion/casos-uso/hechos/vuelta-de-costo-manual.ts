import { ejercicioDe, fechaDelCostoRaiz } from '../../../dominio/hechos/costo-con-fecha.js';
import type { LineaPlanificada, PartidaPlanificada } from '../../../dominio/hechos/plan-de-hecho.js';
import type { VueltaDePuente } from '../../../dominio/hechos/salidas-de-la-puente.js';
import type { EventoConEstado } from '../../puertos/puertos-de-hechos.js';
import { ArmadorDeLineas } from './armador-de-lineas.js';
import type { DependenciasDeHechos } from './dependencias-de-hechos.js';
import type { Hecho } from './salida-resuelta.js';

export interface Vuelta {
  plan: PartidaPlanificada;
  inversa: VueltaDePuente;
  hecho: Hecho;
}

/** @throws FaltaEnlace si el rol de la línea no tiene cuenta. */
export async function esDeResultados(dependencias: DependenciasDeHechos, linea: LineaPlanificada): Promise<boolean> {
  const { enlaces, proveedores, cuentas } = dependencias;
  const cuentaId = await new ArmadorDeLineas(enlaces, proveedores).cuentaDeLinea(linea);
  const [cuenta] = await cuentas.buscarVarias([cuentaId]);
  return cuenta?.tipo === 'resultados';
}

/**
 * La vuelta de un costo manual de un bien de control anterior al inicio: si su contrapartida es de resultados y el costo
 * es de un ejercicio anterior, el Debe va a ajustes y no a esa cuenta, para no cambiar el resultado de este año. El año
 * es el de la fecha del costo y, en los registros de la versión 2, el del día en que se registró.
 * @throws FaltaEnlace si la procedencia no tiene cuenta.
 */
export async function costoManualAnterior(
  dependencias: DependenciasDeHechos,
  { vuelta, salida }: { vuelta: Vuelta; salida: EventoConEstado },
): Promise<Vuelta> {
  const { plan, inversa } = vuelta;
  const [contrapartida, transitoria] = inversa.sinPartida!;
  const fecha = fechaDelCostoRaiz(salida.evento, inversa.clave);
  const dia = await dependencias.calendario.primerDiaAbierto(plan.fechaDelHecho);
  if (ejercicioDe(fecha) >= ejercicioDe(dia) || !(await esDeResultados(dependencias, contrapartida!))) return vuelta;
  const { debe, haber } = contrapartida!;
  const ajuste: LineaPlanificada = { rol: 'ajustes_de_ejercicios_anteriores', debe, haber };
  const conAviso: PartidaPlanificada = { ...plan, aviso: 'costo_de_activo_de_ejercicio_anterior' };
  return { ...vuelta, plan: conAviso, inversa: { ...inversa, sinPartida: [ajuste, transitoria!] } };
}
