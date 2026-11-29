import type { ContextoDeReglas } from '../../../dominio/hechos/plan-de-hecho.js';
import type { RepositorioInicios } from '../../puertos/repositorio-inicios.js';
import type { CalendarioContable } from '../../puertos/puertos-de-hechos.js';

/** Lo que las reglas necesitan saber de la empresa; `null` si la contabilidad aún no se inició (no hay qué contabilizar). */
export async function cargarContextoDeReglas(dependencias: {
  inicios: RepositorioInicios;
  calendario: CalendarioContable;
}): Promise<ContextoDeReglas | null> {
  const inicio = await dependencias.inicios.obtener('compartido');
  if (!inicio) return null;
  return {
    fechaDeInicio: inicio.fecha,
    aperturaArmada: inicio.tieneLaAperturaArmada,
    ejerciciosCerrados: await dependencias.calendario.ejerciciosCerrados(),
  };
}
