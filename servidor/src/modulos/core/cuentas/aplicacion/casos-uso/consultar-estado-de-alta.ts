import { RecursoNoEncontrado } from '../../../compartido/aplicacion/errores.js';
import type { Operador } from '../../../compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../compartido/aplicacion/unidad-de-trabajo.js';
import { Identificador } from '../../../compartido/dominio/identificador.js';
import { cuentaExistente } from '../cuenta-existente.js';
import type { EmpresaEnAltaDto, EstadoDeAltaDto, EstadoDeInstalacionDto } from '../dto/estado-de-alta.dto.js';
import type { CatalogoDeModulos } from '../puertos/catalogo-de-modulos.js';
import {
  FalloDeEstadoDeModulo,
  type CatalogoDeAlta,
  type ClaveRequerida,
  type FilaDeAlta,
  type LecturasDeAlta,
  type RegistroDeFallosDeAlta,
  type ValoresDeInstalacionParaAlta,
} from '../puertos/lecturas-de-alta.js';
import type { RepositorioCuentas } from '../puertos/repositorio-cuentas.js';

/** Clave del contacto de soporte: va en la misma lectura, pero se muestra como dato y no como pendiente. */
export const CLAVE_DEL_CONTACTO = 'core.ayuda.contacto_de_soporte';

interface Dependencias {
  unidadDeTrabajo: UnidadDeTrabajo;
  repositorio: RepositorioCuentas;
  modulos: CatalogoDeModulos;
  alta: CatalogoDeAlta;
  lecturas: LecturasDeAlta;
  instalacion: ValoresDeInstalacionParaAlta;
  fallos: RegistroDeFallosDeAlta;
}

export interface SolicitudDeEstadoDeAlta {
  operador: Operador;
  cuentaId: string;
  direccionIp: string | null;
}

/**
 * Lo que soporte debe dejar listo al dar de alta una cuenta (S-13 del diseño de la ayuda). La lectura entre cuentas
 * ocurre dentro de la unidad de trabajo de soporte, con la función de la base que exige superacceso; la consulta deja
 * su entrada en la bitácora de superacceso en la misma transacción. Solo avisa: nada se escribe en la cuenta.
 */
export class ConsultarEstadoDeAlta {
  constructor(private readonly dependencias: Dependencias) {}

  async ejecutar({ operador, cuentaId, direccionIp }: SolicitudDeEstadoDeAlta): Promise<EstadoDeAltaDto> {
    const { unidadDeTrabajo, lecturas, instalacion } = this.dependencias;
    if (!(await instalacion.guiaActiva())) throw new RecursoNoEncontrado('La guía de alta');
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await lecturas.fijarTiempos();
      const estado = await this.armar(cuentaId);
      await lecturas.registrarConsulta({ usuarioId: operador.usuarioId, cuentaId, direccionIp });
      return estado;
    });
  }

  private async armar(cuentaId: string): Promise<EstadoDeAltaDto> {
    const { repositorio, modulos, alta, lecturas, instalacion } = this.dependencias;
    await cuentaExistente(repositorio, cuentaId);
    const activos = modulos.activos(await repositorio.modulosContratados(Identificador.desde(cuentaId)));
    const requeridas = alta.requeridas(activos);
    const claves = [CLAVE_DEL_CONTACTO, ...requeridas.map((r) => r.clave)];
    const filas = await lecturas.filasDeAlta(cuentaId, claves);
    const enInstalacion = await instalacion.definidasEnLaInstalacion(claves);
    return {
      modulos: modulos.estados(activos).map(({ clave, nombre, activo }) => ({ clave, nombre, activo })),
      empresas: empresasDe(filas, requeridas, enInstalacion),
      contacto: {
        propio: filas.some((f) => f.clave === CLAVE_DEL_CONTACTO && f.definida),
        general: enInstalacion.has(CLAVE_DEL_CONTACTO),
      },
      instalacion: await this.estadosDeLaInstalacion(activos),
    };
  }

  private async estadosDeLaInstalacion(activos: ReadonlySet<string>): Promise<EstadoDeInstalacionDto[]> {
    const { unidadDeTrabajo, alta } = this.dependencias;
    try {
      return await unidadDeTrabajo.aislar(() => alta.estadosDeLaInstalacion(activos));
    } catch (error) {
      this.dependencias.fallos.fallo(
        error instanceof FalloDeEstadoDeModulo
          ? { modulo: error.modulo, error: error.causa }
          : { modulo: 'desconocido', error },
      );
      return [];
    }
  }
}

/** Una empresa activa aparece aunque sus módulos no pidan claves: la fila del contacto la trae siempre. */
function empresasDe(
  filas: readonly FilaDeAlta[],
  requeridas: readonly ClaveRequerida[],
  enInstalacion: ReadonlySet<string>,
): EmpresaEnAltaDto[] {
  const porEmpresa = new Map<string, Map<string, boolean>>();
  for (const { empresaId, clave, definida } of filas) {
    const definidas = porEmpresa.get(empresaId) ?? new Map<string, boolean>();
    if (clave !== CLAVE_DEL_CONTACTO) definidas.set(clave, definida);
    porEmpresa.set(empresaId, definidas);
  }
  return [...porEmpresa].map(([empresaId, definidas]) => ({
    empresaId,
    requeridas: requeridas.map(({ clave, descripcion }) => ({
      clave,
      descripcion,
      definida: (definidas.get(clave) ?? false) || enInstalacion.has(clave),
    })),
  }));
}
