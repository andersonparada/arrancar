import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Especie } from '../../../dominio/especies.js';
import type { ExistenciasDelHato } from '../../../dominio/existencias-del-hato.js';
import { armarExistencias } from '../../../dominio/existencias-del-hato.js';
import { fincasDelReporte, type DependenciasDeReportes, type ReporteDeGanaderia } from './dependencias-de-reportes.js';

export interface FiltroDeExistencias {
  /** Por omisión, hoy. */
  fecha?: string | undefined;
  localidadId?: string | undefined;
  especie?: Especie | undefined;
}

/** Reporte «Existencias de ganado a una fecha» (§13): lo propio aparte de lo que está en sociedad o es de otros. */
export class ExistenciasDelHatoReporte implements ReporteDeGanaderia<FiltroDeExistencias, ExistenciasDelHato> {
  constructor(private readonly dependencias: DependenciasDeReportes) {}

  ejecutar(operador: Operador, filtro: FiltroDeExistencias): Promise<ExistenciasDelHato> {
    const { unidadDeTrabajo, reloj, hato, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const fecha = filtro.fecha ?? (await reloj.hoy(operador));
      const visibles = await fincasDelReporte(this.dependencias, filtro.localidadId);
      const tenencias = await consultas.tenenciasDeLasFincas();
      const cortes = (await hato.existenciasEn(fecha)).filter(
        (corte) => visibles.has(corte.localidadId) && (!filtro.especie || corte.especie === filtro.especie),
      );
      const fincas = new Map(
        [...visibles.values()].map((finca) => [
          finca.id,
          { nombre: finca.nombre, tenencia: tenencias.get(finca.id) ?? null },
        ]),
      );
      return armarExistencias({ fecha, cortes, fincas, soloFincasAsignadas: await consultas.alcanceLimitado() });
    });
  }
}
