import {
  AuditoriaEnMemoria,
  PublicadorEventosEnMemoria,
  UnidadDeTrabajoEnMemoria,
  operadorDePrueba,
} from '../../core/compartido/pruebas/dobles-compartidos.js';
import type { DependenciasDeCargos } from '../aplicacion/casos-uso/cargos-de-depreciacion/dependencias-de-cargos.js';
import type { Ciclo } from '../dominio/ciclo.js';
import { cicloEnCurso, LOCALIDAD_DE_REPARTOS } from './armar-repartos.soporte.js';
import { FechasAbiertasFijas } from './dobles-de-asignaciones.js';
import {
  ActivosDeCultivosEnMemoria,
  CargosEnMemoria,
  DepreciacionFija,
  ReferenciasDeCargosEnMemoria,
} from './dobles-de-cargos.js';
import { ConfiguracionDeAsignacionesFija, FechaDeInicioContableFija } from './dobles-de-aviso-de-inicio.soporte.js';
import { AuxiliarEnMemoria, CiclosEnMemoria } from './dobles-de-labores.js';
import { BolsaFija } from './dobles-de-repartos.js';

export const operadorDeCargos = operadorDePrueba();
export const LOCALIDAD_DE_CARGOS = LOCALIDAD_DE_REPARTOS;
export const RUBRO_OTROS = '00000000-0000-4000-8000-0000000000c1';
export const RUBRO_PREPARACION = '00000000-0000-4000-8000-0000000000c2';
export const RUBRO_ELEGIDO = '00000000-0000-4000-8000-0000000000c3';
export const TRACTOR = '00000000-0000-4000-8000-0000000000d1';
export const CAFETAL = '00000000-0000-4000-8000-0000000000d2';
export const PLANTACION = '00000000-0000-4000-8000-0000000000e1';
export const CLASE_DE_ACTIVO = '00000000-0000-4000-8000-0000000000e2';

/**
 * Todo lo que necesitan las pruebas de los cargos por depreciación, en memoria: un tractor (maquinaria, Q1,500.00 de
 * depreciación en abril) y un cafetal (plantación con su campaña abierta, Q800.00), con el mes de abril cerrado.
 */
export function armarCargos(ciclos: Ciclo[] = [cicloEnCurso()]) {
  const cargos = new CargosEnMemoria();
  const auxiliar = new AuxiliarEnMemoria();
  const auditoria = new AuditoriaEnMemoria();
  const publicador = new PublicadorEventosEnMemoria();
  const bolsa = new BolsaFija(0);
  const fechas = new FechasAbiertasFijas();
  const campana = ciclos[0]!;
  const depreciacion = new DepreciacionFija([
    { activoId: TRACTOR, localidadId: LOCALIDAD_DE_CARGOS, montoCentavos: 150_000, cerrada: true },
    { activoId: CAFETAL, localidadId: LOCALIDAD_DE_CARGOS, montoCentavos: 80_000, cerrada: true },
  ]);
  const activos = new ActivosDeCultivosEnMemoria(
    [
      { activoId: TRACTOR, codigo: 'AF-1', descripcion: 'Tractor', claseId: CLASE_DE_ACTIVO, plantacionId: null },
      { activoId: CAFETAL, codigo: 'AF-2', descripcion: 'Cafetal', claseId: CLASE_DE_ACTIVO, plantacionId: PLANTACION },
    ],
    { [PLANTACION]: { cicloId: campana.id.valor, codigo: 'C-1' } },
  );
  const dependencias: DependenciasDeCargos = {
    unidadDeTrabajo: new UnidadDeTrabajoEnMemoria(),
    auditoria,
    reloj: { hoy: async () => '2026-06-10' },
    publicadorDeEventos: publicador,
    ciclos: new CiclosEnMemoria(ciclos),
    auxiliar,
    repositorio: cargos,
    consultas: cargos,
    bolsa,
    depreciacion,
    activos,
    fechas,
    referencias: new ReferenciasDeCargosEnMemoria([RUBRO_ELEGIDO], [LOCALIDAD_DE_CARGOS], {
      Otros: { id: RUBRO_OTROS, nombre: 'Otros' },
      'Preparación de tierra': { id: RUBRO_PREPARACION, nombre: 'Preparación de tierra' },
    }),
    fechaDeInicioContable: new FechaDeInicioContableFija(null),
    configuracionDeAvisos: new ConfiguracionDeAsignacionesFija(true),
  };
  return { campana, cargos, auxiliar, auditoria, publicador, bolsa, fechas, depreciacion, activos, dependencias };
}
