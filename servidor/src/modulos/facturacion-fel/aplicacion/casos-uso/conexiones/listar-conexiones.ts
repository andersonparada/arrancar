import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { admiteFacturaDePrueba, type Conexion } from '../../../dominio/conexion.js';
import type { CertificadorFel } from '../../puertos/certificador-fel.js';
import type { CredencialGuardada, RepositorioDeConexiones } from '../../puertos/repositorio-de-conexiones.js';
import type { CertificadoresDisponibles } from '../../puertos/servicios-de-conexion.js';

/** Lo único que sale de una credencial: nunca su valor. */
export interface EstadoDeCredencial {
  campo: string;
  guardada: boolean;
  cambiadaEn: Date | null;
  cambiadaPor: string | null;
}

export type ConexionDto = Conexion & {
  certificadorNombre: string;
  credenciales: EstadoDeCredencial[];
  admiteFacturaDePrueba: boolean;
};

function estadoDe(campo: string, guardadas: readonly CredencialGuardada[]): EstadoDeCredencial {
  const guardada = guardadas.find((una) => una.campo === campo);
  return {
    campo,
    guardada: guardada !== undefined,
    cambiadaEn: guardada?.cambiadaEn ?? null,
    cambiadaPor: guardada?.cambiadaPor ?? null,
  };
}

export function conexionDto(
  conexion: Conexion,
  certificador: CertificadorFel | null,
  guardadas: readonly CredencialGuardada[],
): ConexionDto {
  const suyas = guardadas.filter((una) => una.conexionId === conexion.id);
  return {
    ...conexion,
    certificadorNombre: certificador?.nombre ?? conexion.certificador,
    admiteFacturaDePrueba: admiteFacturaDePrueba(conexion, certificador?.capacidades.separaAmbientes),
    credenciales: (certificador?.credenciales ?? []).map(({ campo }) => estadoDe(campo, suyas)),
  };
}

interface Dependencias {
  unidadDeTrabajo: UnidadDeTrabajo;
  repositorio: RepositorioDeConexiones;
  certificadores: CertificadoresDisponibles;
}

export class ListarConexiones {
  constructor(private readonly dependencias: Dependencias) {}

  ejecutar(operador: Operador): Promise<ConexionDto[]> {
    const { unidadDeTrabajo, repositorio, certificadores } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const conexiones = await repositorio.listar();
      const guardadas = await repositorio.credenciales();
      return conexiones.map((una) => conexionDto(una, certificadores.de(una.certificador), guardadas));
    });
  }
}
