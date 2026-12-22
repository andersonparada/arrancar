import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { PublicadorEventos } from '../../../../core/compartido/aplicacion/publicador-eventos.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { CargoDeDepreciacion } from '../../../dominio/cargo-de-depreciacion.js';
import type { Ciclo } from '../../../dominio/ciclo.js';
import { CargoDeDepreciacionAnulado, DepreciacionCargada } from '../../../dominio/eventos.js';
import { fechaDeAsignacion, type FechaDeAsignacion } from '../../../dominio/fecha-de-asignacion.js';
import { ultimoDiaDelMes } from '../../../dominio/meses.js';
import { AVISO_DEPRECIACION_ANTERIOR_AL_INICIO } from '../../../dominio/reglas-de-cargos.js';
import { fechaContableDelReparto } from '../../../dominio/reglas-de-reparto.js';
import type { AvisoDeCargo } from '../../dto/cargo-de-depreciacion.dto.js';
import type { ConfiguracionDeAsignaciones, FechaDeInicioContable, FechasAbiertas } from '../../puertos/asignaciones.js';
import type {
  ActivosDeCultivos,
  ConsultasDeCargos,
  DepreciacionDeActivos,
  ReferenciasDeCargos,
  RepositorioDeCargos,
} from '../../puertos/cargos-de-depreciacion.js';
import type { AuxiliarDeCostos } from '../../puertos/labores.js';
import type { BolsaDeLaLocalidad } from '../../puertos/repartos.js';
import type { RepositorioCiclos } from '../../puertos/repositorio-ciclos.js';

/** Lo que usan los casos de uso de los cargos por depreciación. */
export interface DependenciasDeCargos {
  unidadDeTrabajo: UnidadDeTrabajo;
  auditoria: Auditoria;
  reloj: Reloj;
  publicadorDeEventos: PublicadorEventos;
  ciclos: RepositorioCiclos;
  auxiliar: AuxiliarDeCostos;
  repositorio: RepositorioDeCargos;
  consultas: ConsultasDeCargos;
  bolsa: BolsaDeLaLocalidad;
  depreciacion: DepreciacionDeActivos;
  activos: ActivosDeCultivos;
  fechas: FechasAbiertas;
  referencias: ReferenciasDeCargos;
  fechaDeInicioContable: FechaDeInicioContable;
  configuracionDeAvisos: ConfiguracionDeAsignaciones;
}

/** El último día del mes (sin pasar de hoy), movido al primer día abierto si su período ya cerró. */
export async function fechaContableDelCargo(
  dependencias: Pick<DependenciasDeCargos, 'reloj' | 'fechas'>,
  entrada: { operador: Operador; mes: string },
): Promise<FechaDeAsignacion> {
  const { operador, mes } = entrada;
  const hoy = await dependencias.reloj.hoy(operador);
  const fecha = fechaContableDelReparto(ultimoDiaDelMes(mes), hoy);
  const abierto = await dependencias.fechas.primerDiaAbierto(operador, fecha);
  return fechaDeAsignacion({ fechaDelOrigen: fecha, cierreDelCiclo: null, primerDiaAbierto: abierto });
}

/** El aviso de que la fecha se movió al primer período abierto; ninguno si no se movió. */
export function avisosDeFecha(fecha: FechaDeAsignacion): AvisoDeCargo[] {
  if (!fecha.movidaAPeriodoAbierto) return [];
  return [
    {
      codigo: 'fecha_movida_a_periodo_abierto',
      mensaje: `El período contable del ${fecha.fechaOriginal} ya está cerrado: el cargo lleva la fecha ${fecha.fecha}.`,
      fechaOriginal: fecha.fechaOriginal ?? undefined,
    },
  ];
}

/**
 * No bloquea, no se guarda ni se audita: avisa si el mes cargado terminó antes del inicio de la contabilidad y la empresa
 * no apagó el aviso. Sin Contabilidad activa, o sin inicio, no dice nada.
 */
export async function avisosDelInicioContable(
  dependencias: Pick<DependenciasDeCargos, 'fechaDeInicioContable' | 'configuracionDeAvisos'>,
  entrada: { operador: Operador; mes: string },
): Promise<AvisoDeCargo[]> {
  const { operador, mes } = entrada;
  if (!(await dependencias.configuracionDeAvisos.avisarOrigenAnteriorAlInicio(operador))) return [];
  const inicio = await dependencias.fechaDeInicioContable.obtener(operador);
  if (inicio === null || ultimoDiaDelMes(mes) >= inicio) return [];
  return [{ codigo: 'origen_anterior_al_inicio', mensaje: AVISO_DEPRECIACION_ANTERIOR_AL_INICIO }];
}

/** Lo que dicen los eventos de un cargo; el ciclo es nulo cuando va a la bolsa común. */
export function datosDeEventoDeCargo(entrada: {
  empresaId: string;
  ciclo: Ciclo | null;
  cargo: CargoDeDepreciacion;
  claseDeActivoId: string;
}) {
  const { empresaId, ciclo, cargo, claseDeActivoId } = entrada;
  const p = cargo.instantanea();
  const propiedadesDelCiclo = ciclo?.instantanea();
  return {
    empresaId,
    localidadId: p.localidadId,
    cicloId: p.cicloId,
    cultivoId: propiedadesDelCiclo?.cultivoId ?? null,
    claseDeCiclo: propiedadesDelCiclo?.clase ?? null,
    fecha: p.fecha,
    mes: p.mes,
    cargoId: p.id.valor,
    activoFijoId: p.activoFijoId,
    claseDeActivoId,
    aBolsa: cargo.aBolsa,
    montoCentavos: p.montoCentavos,
  };
}

type DatosDeEvento = ReturnType<typeof datosDeEventoDeCargo>;

/** Anuncia dentro de la unidad de trabajo que se cargó una depreciación; si se deshace, el evento tampoco queda. */
export function publicarCargo({ publicadorDeEventos }: DependenciasDeCargos, datos: DatosDeEvento): Promise<void> {
  return publicadorDeEventos.publicar([new DepreciacionCargada(datos)]);
}

/** Compensa el cargo cuando se anula. */
export function publicarAnulacionDeCargo(
  { publicadorDeEventos }: DependenciasDeCargos,
  datos: DatosDeEvento,
): Promise<void> {
  return publicadorDeEventos.publicar([new CargoDeDepreciacionAnulado(datos)]);
}
