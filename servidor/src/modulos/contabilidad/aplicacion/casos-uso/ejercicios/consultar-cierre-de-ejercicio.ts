import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { MES_DE_CIERRE } from '../../../dominio/periodo.js';
import type { CierreDelEjercicioDto } from '../../dto/ejercicio.dto.js';
import type { ConstanciaDeEjercicio } from '../../puertos/puertos-de-ejercicios.js';
import type { DependenciasDeEjercicios } from './dependencias-de-ejercicios.js';

const sinCerrar = (ejercicio: number): CierreDelEjercicioDto => ({
  ejercicio,
  cerrado: false,
  definitivo: false,
  cerradoEn: null,
  partidaDeCierreId: null,
  partidaDeTrasladoId: null,
  destino: null,
  resultado: null,
});

/** Un año definitivo puede no tener constancia: entonces no hay partidas ni resultado que decir. */
function deLaConstancia(constancia: ConstanciaDeEjercicio | null, veCifras: boolean) {
  if (!constancia) return {};
  const { partidaDeCierreId, partidaDeTrasladoId, destino, resultadoCentavos } = constancia;
  const resultado = veCifras ? deCentavos(resultadoCentavos) : null;
  return { partidaDeCierreId, partidaDeTrasladoId, destino, resultado };
}

/**
 * Cómo está el cierre de un año (`periodos.ver`): si está cerrado, desde cuándo y qué partidas hizo. El resultado solo
 * se dice a quien ve reportes.
 */
export class ConsultarCierreDeEjercicio {
  constructor(private readonly dependencias: DependenciasDeEjercicios) {}

  ejecutar(operador: Operador, ejercicio: number, { veCifras }: { veCifras: boolean }): Promise<CierreDelEjercicioDto> {
    const { unidadDeTrabajo, periodos, constancias } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const el13 = (await periodos.listar()).find((p) => p.ejercicio === ejercicio && p.mes === MES_DE_CIERRE);
      if (!el13 || el13.estado === 'abierto') return sinCerrar(ejercicio);
      return {
        ...sinCerrar(ejercicio),
        cerrado: true,
        definitivo: el13.estado === 'definitivo',
        cerradoEn: el13.cerradoEn?.toISOString() ?? null,
        ...deLaConstancia(await constancias.vigente(ejercicio), veCifras),
      };
    });
  }
}
