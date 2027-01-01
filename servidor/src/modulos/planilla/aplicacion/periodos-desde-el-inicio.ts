import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import type { ModulosActivosDeLaCuenta } from '../../core/mediador/aplicacion/puertos/modulos-activos-de-la-cuenta.js';
import {
  PeriodoAnteriorAlInicio,
  terminoAntesDelInicio,
  type FechasDeLaPlanilla,
} from '../dominio/periodo-anterior-al-inicio.js';
import type { CargaInicial } from './puertos/puertos-de-saldos-iniciales.js';

export interface DependenciasDePeriodosDesdeElInicio {
  cargaInicial: CargaInicial;
  modulos: ModulosActivosDeLaCuenta;
}

/** Que ninguna planilla pague lo que ya se pagó antes del inicio de la empresa: al crearla y otra vez al aprobarla. */
export class PeriodosDesdeElInicio {
  constructor(private readonly dependencias: DependenciasDePeriodosDesdeElInicio) {}

  /** @throws PeriodoAnteriorAlInicio */
  async exigir(operador: Operador, planilla: FechasDeLaPlanilla): Promise<void> {
    const { cargaInicial, modulos } = this.dependencias;
    const { fechaDeInicio } = await cargaInicial.obtener(operador);
    if (fechaDeInicio === null || !terminoAntesDelInicio(planilla, fechaDeInicio)) return;
    const activos = await modulos.activosPara(operador.cuentaId);
    throw new PeriodoAnteriorAlInicio(planilla, {
      inicio: fechaDeInicio,
      modulos: { contabilidad: activos.has('contabilidad'), bancos: activos.has('bancos') },
    });
  }
}
