import { emparejarTarjetas, compararPersonas } from '../../../dominio/dias-de-cuadrilla/cambios-del-dia.js';
import type * as filas from '../../puertos/puertos-de-dias.js';
import type { PagoDelDia } from '../../puertos/puertos-de-correccion-de-dias.js';
import { anularSusNovedades, type DiaLeido } from './dia-por-cambiar.js';
import type { DependenciasDeCorreccion } from './dependencias-de-dias.js';
import { escribirElDia } from './escribir-el-dia.js';
import { filasDeLaPersona, filasDeTarjetas, type DatosDeLasFilas, type FilasDeLaPersona } from './filas-del-dia.js';
import type { PlanDeLaPersona } from '../../../dominio/dias-de-cuadrilla/plan-del-dia.js';

const guardadasDe = ({ detalle }: DiaLeido) =>
  detalle.asistencias.map((asistencia) => ({
    asistencia,
    renglones: detalle.renglones.filter((r) => r.asistenciaId === asistencia.id),
  }));

/** Las filas que quedarían, con las tarjetas que se conservan, comparadas con las guardadas. */
export function compararElDia(
  leido: DiaLeido,
  { planes, datos, enPlanilla }: { planes: PlanDeLaPersona[]; datos: DatosDeLasFilas; enPlanilla: Set<string> },
) {
  const tarjetas = emparejarTarjetas<filas.FilaDeTarjeta>(leido.detalle.tarjetas, filasDeTarjetas(datos));
  const nuevas = planes.map((plan) => filasDeLaPersona(plan, tarjetas.escritas, datos));
  const personas = compararPersonas({ guardadas: guardadasDe(leido), nuevas }, enPlanilla);
  return { tarjetas, personas };
}

export type CambiosDelDia = ReturnType<typeof compararElDia>;

export const hayCambios = ({ tarjetas, personas }: CambiosDelDia, antes: boolean, despues: boolean) =>
  antes !== despues ||
  [tarjetas.agregadas, tarjetas.cambiadas, tarjetas.retiradas, personas.retiradas, personas.agregadas].some(
    (lista) => lista.length > 0,
  );

/** Quien se dio de alta con el día lo sigue diciendo aunque se le cambie. */
function conSusAltas(agregadas: FilasDeLaPersona[], { detalle }: DiaLeido): FilasDeLaPersona[] {
  const altas = new Set(detalle.asistencias.filter((a) => a.altaEnElDia).map((a) => a.trabajadorId));
  return agregadas.map((f) =>
    altas.has(f.asistencia.trabajadorId) ? { ...f, asistencia: { ...f.asistencia, altaEnElDia: true } } : f,
  );
}

/** Primero deja de valer lo anterior (libera a cada persona) y después escribe lo nuevo. */
export async function escribirLaCorreccion(
  dependencias: DependenciasDeCorreccion,
  leido: DiaLeido,
  { cambios, pagos }: { cambios: CambiosDelDia; pagos: PagoDelDia[] },
): Promise<void> {
  const { correccion } = dependencias;
  const { tarjetas, personas } = cambios;
  const asistencias = personas.retiradas.map(({ asistencia }) => asistencia.id);
  await correccion.retirar({ asistencias, tarjetas: tarjetas.retiradas });
  await anularSusNovedades(dependencias, pagos, new Set(asistencias));
  for (const tarjeta of tarjetas.cambiadas) await correccion.cambiarTarjeta(tarjeta);
  await escribirElDia(dependencias, { tarjetas: tarjetas.agregadas, filas: conSusAltas(personas.agregadas, leido) });
}
