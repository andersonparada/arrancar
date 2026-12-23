import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { ContextoDeReglas } from '../../../dominio/hechos/plan-de-hecho.js';
import type { RepositorioInicios } from '../../puertos/repositorio-inicios.js';
import type { CalendarioContable, PoliticasDeContabilizacion } from '../../puertos/puertos-de-hechos.js';

/** Lo que las reglas necesitan saber de la empresa; `null` si la contabilidad aún no se inició (no hay qué contabilizar). */
export async function cargarContextoDeReglas(
  dependencias: { inicios: RepositorioInicios; calendario: CalendarioContable; politicas: PoliticasDeContabilizacion },
  operador: Operador,
): Promise<ContextoDeReglas | null> {
  const inicio = await dependencias.inicios.obtener('compartido');
  if (!inicio) return null;
  return {
    fechaDeInicio: inicio.fecha,
    aperturaArmadaEn: inicio.armadaEn,
    ejerciciosCerrados: await dependencias.calendario.ejerciciosCerrados(),
    comisionesConFactura: await dependencias.politicas.comisionesConFactura(operador),
    ajusteDeLoSalido: await dependencias.politicas.ajusteDeLoSalido(operador),
    ajusteDeLoProducido: await dependencias.politicas.ajusteDeLoProducido(operador),
  };
}
