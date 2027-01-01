import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { ContextoDeReglas } from '../../../dominio/hechos/plan-de-hecho.js';
import type { InicioContable } from '../../../dominio/inicio.js';
import type { EstadoDeLaCarga } from '../../puertos/carga-inicial.js';
import type { RepositorioInicios } from '../../puertos/repositorio-inicios.js';
import type { CalendarioContable, PoliticasDeContabilizacion } from '../../puertos/puertos-de-hechos.js';

/** El inicio de la contabilidad y lo que las reglas necesitan saber de la empresa. */
export interface ContextoCargado {
  inicio: InicioContable;
  contexto: ContextoDeReglas;
}

/**
 * `null` si la contabilidad aún no se inició (no hay qué contabilizar). La carga inicial se lee antes del candado de
 * contabilizar (el mismo orden que al cambiarla) y quien llama mira con `inicio` si las dos fechas concuerdan.
 */
export async function cargarContextoDeReglas(
  dependencias: { inicios: RepositorioInicios; calendario: CalendarioContable; politicas: PoliticasDeContabilizacion },
  operador: Operador,
  carga: EstadoDeLaCarga,
): Promise<ContextoCargado | null> {
  const inicio = await dependencias.inicios.obtener('compartido');
  if (!inicio) return null;
  const contexto = {
    fechaDeInicio: inicio.fecha,
    inicioDeLaEmpresa: carga.fechaDeInicio,
    aperturaArmadaEn: inicio.armadaEn,
    armadosDeLaApertura: inicio.armados,
    ejerciciosCerrados: await dependencias.calendario.ejerciciosCerrados(),
    comisionesConFactura: await dependencias.politicas.comisionesConFactura(operador),
    ajusteDeLoSalido: await dependencias.politicas.ajusteDeLoSalido(operador),
    ajusteDeLoProducido: await dependencias.politicas.ajusteDeLoProducido(operador),
    tipoDePersona: await dependencias.politicas.tipoDePersona(operador),
  };
  return { inicio, contexto };
}
