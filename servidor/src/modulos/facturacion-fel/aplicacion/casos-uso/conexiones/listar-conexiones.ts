import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { admiteFacturaDePrueba, type Conexion } from '../../../dominio/conexion.js';
import type { CertificadorFel } from '../../puertos/certificador-fel.js';
import type { FormasDeLasConexiones, SolicitudesDeUnaConexion } from '../../puertos/cambio-de-certificador.js';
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
  /** Hay formas de venta activas que certifican con ella: se puede cambiar de certificador o volver al portal. */
  certificaVentas?: boolean;
  /** Notas que la SAT rechazó por ella y nadie ha decidido: se avisan antes de cerrarla. */
  notasSinDecidir?: number;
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
  formas?: Pick<FormasDeLasConexiones, 'de'>;
  solicitudes?: Pick<SolicitudesDeUnaConexion, 'contarNotasSinDecidir'>;
}

export class ListarConexiones {
  constructor(private readonly dependencias: Dependencias) {}

  ejecutar(operador: Operador): Promise<ConexionDto[]> {
    const { unidadDeTrabajo, repositorio, certificadores } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const guardadas = await repositorio.credenciales();
      const lista: ConexionDto[] = [];
      for (const una of await repositorio.listar()) {
        const dto = conexionDto(una, certificadores.de(una.certificador), guardadas);
        const notasSinDecidir = await this.dependencias.solicitudes?.contarNotasSinDecidir(una.id);
        lista.push({ ...dto, certificaVentas: await this.certificaVentas(operador, una), notasSinDecidir });
      }
      return lista;
    });
  }

  private async certificaVentas(operador: Operador, { id, uso, estado }: Conexion): Promise<boolean> {
    const { formas } = this.dependencias;
    if (!formas || uso !== 'operacion' || (estado !== 'activa' && estado !== 'solo_consulta')) return false;
    return (await formas.de(operador, id)).some((forma) => forma.activa);
  }
}
