import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { NotaAntesDeSuFecha } from '../../../dominio/errores-de-salida.js';
import { fechaDeEfectoDeNota } from '../../../dominio/fecha-de-efecto-de-nota.js';
import type { LineaConReferencia } from '../../puertos/lineas-del-libro.js';
import type { DependenciasDeCostos } from './dependencias-de-costos.js';
import type { ParteDeCosto } from './plan-de-capitalizacion.js';

interface Operacion {
  partes: readonly ParteDeCosto[];
  lineas: ReadonlyMap<string, LineaConReferencia>;
}

/** Las líneas de notas sin marca que van a un activo del balance: las de un bien de control no llevan partida. */
function notasHaciaActivos({ partes, lineas }: Operacion): LineaConReferencia[] {
  const ids = partes
    .filter(({ linea }) => linea.tipoDeDocumento === 'nota_de_credito' && !linea.esActivoFijo)
    .filter(({ activo }) => activo.instantanea().tipoDeRegistro !== 'bien_de_control')
    .map(({ linea }) => linea.lineaId);
  return [...new Set(ids)].map((id) => lineas.get(id)!);
}

/**
 * La capitalización lleva la fecha de hoy: antes de la fecha de efecto de una nota sin marca, el activo entraría a la
 * apertura ya rebajado y el gasto del primer año quedaría más bajo sin ningún aviso (CT-ORI-g, C-8). Con Contabilidad
 * activa o apagada. En las mejoras lo cubre la fecha de la mejora (C-7).
 * @throws NotaAntesDeSuFecha con la nota de fecha de efecto más reciente; no se guarda nada.
 */
export async function exigirNotasEnSuFecha(
  { cargaInicial, reloj }: Pick<DependenciasDeCostos, 'cargaInicial' | 'reloj'>,
  operador: Operador,
  operacion: Operacion,
): Promise<void> {
  const notas = notasHaciaActivos(operacion);
  if (notas.length === 0) return;
  const { fechaDeInicio } = await cargaInicial.obtener(operador);
  const hoy = await reloj.hoy(operador);
  const pendientes = notas
    .map((nota) => ({ documento: nota.documento, ...fechaDeEfectoDeNota(nota.fechaEmision, fechaDeInicio) }))
    .filter(({ fecha }) => hoy < fecha)
    .sort((una, otra) => una.fecha.localeCompare(otra.fecha));
  const ultima = pendientes.at(-1);
  if (ultima) throw new NotaAntesDeSuFecha({ ...ultima, hayOtrasLineas: operacion.lineas.size > pendientes.length });
}
