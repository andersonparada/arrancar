import type { Cuadrilla } from '../../../dominio/cuadrillas/cuadrilla.js';
import type { CuadrillaDto, VistaDeCuadrilla } from '../../dto/cuadrilla.dto.js';
import { proyectarMontosDeCuadrilla } from '../../proyector-de-cuadrillas.js';
import {
  cuadrillaExistente,
  RECURSO_DE_CUADRILLAS,
  type DependenciasDeCuadrillas,
  type Operador,
} from './dependencias-de-cuadrillas.js';

interface PeticionDeEstado {
  cuadrillaId: string;
  vigenteHasta: string | null;
  vista: VistaDeCuadrilla;
}

/** Cambia el estado con su rastro (`anterior` es la cuadrilla como estaba). */
async function cambiarEstado(
  dependencias: DependenciasDeCuadrillas,
  operador: Operador,
  {
    peticion,
    accion,
    cambiar,
  }: { peticion: PeticionDeEstado; accion: 'cerrar' | 'reabrir'; cambiar: (c: Cuadrilla) => Promise<void> | void },
): Promise<CuadrillaDto> {
  const { unidadDeTrabajo, repositorio, consultas, auditoria } = dependencias;
  const { cuadrillaId, vista } = peticion;
  return unidadDeTrabajo.ejecutar(operador, async () => {
    const cuadrilla = await cuadrillaExistente(repositorio, cuadrillaId);
    const antes = await consultas.obtener(cuadrillaId);
    await cambiar(cuadrilla);
    await repositorio.guardar(cuadrilla);
    await auditoria.registrar({ recurso: RECURSO_DE_CUADRILLAS, registroId: cuadrillaId, accion, anterior: antes });
    return proyectarMontosDeCuadrilla(await consultas.obtener(cuadrillaId), vista);
  });
}

export class CerrarCuadrilla {
  constructor(private readonly dependencias: DependenciasDeCuadrillas) {}

  /**
   * Cierra la cuadrilla: ya no admite jornadas nuevas (repartir las que tiene, sí). Avisa si quedan sin repartir.
   * @throws RecursoNoEncontrado o FechaFueraDeLaCuadrilla si la fecha es anterior a su última jornada.
   */
  async ejecutar(operador: Operador, peticion: PeticionDeEstado & { vigenteHasta: string }): Promise<CuadrillaDto> {
    const dto = await cambiarEstado(this.dependencias, operador, {
      peticion,
      accion: 'cerrar',
      cambiar: async (cuadrilla) => {
        const { ultima } = await this.dependencias.consultas.resumenDeJornadas(peticion.cuadrillaId);
        cuadrilla.cerrar(peticion.vigenteHasta, ultima);
      },
    });
    const aviso = dto.jornadasSinRepartir > 0 ? ['jornadas_sin_repartir_al_cerrar'] : [];
    return { ...dto, avisos: [...dto.avisos, ...aviso] };
  }
}

export class ReabrirCuadrilla {
  constructor(private readonly dependencias: DependenciasDeCuadrillas) {}

  /** Vuelve a abrirla sin fecha final o con otra. @throws RecursoNoEncontrado o FechaFueraDeLaCuadrilla */
  ejecutar(operador: Operador, peticion: PeticionDeEstado): Promise<CuadrillaDto> {
    return cambiarEstado(this.dependencias, operador, {
      peticion,
      accion: 'reabrir',
      cambiar: async (cuadrilla) => {
        const { ultima } = await this.dependencias.consultas.resumenDeJornadas(peticion.cuadrillaId);
        cuadrilla.reabrir(peticion.vigenteHasta, ultima);
      },
    });
  }
}
