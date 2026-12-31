import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import {
  ConexionConRechazadasSinResolver,
  ConexionConSolicitudesSinResolver,
  exigirEstado,
} from '../../../dominio/conexion.js';
import { exigirConexion } from '../../acceso-de-la-conexion.js';
import type { FormasDeLasConexiones, SolicitudesDeUnaConexion } from '../../puertos/cambio-de-certificador.js';
import { RECURSO_DE_CONEXIONES, type DependenciasDeConexion } from './dependencias.js';

/** El final: no vuelve y sus credenciales se borran. */
export class CerrarConexion {
  constructor(
    private readonly dependencias: DependenciasDeConexion & {
      solicitudes: Pick<SolicitudesDeUnaConexion, 'contarSinResolver' | 'contarRechazadasSinResolver'>;
      formas: Pick<FormasDeLasConexiones, 'de'>;
    },
  ) {}

  ejecutar(operador: Operador, { conexionId }: { conexionId: string }): Promise<void> {
    const { unidadDeTrabajo, repositorio, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const anterior = await exigirConexion(repositorio, conexionId);
      exigirEstado(anterior, ['borrador', 'activa', 'solo_consulta'], 'cerrar');
      await this.exigirSinPendientes(operador, conexionId);
      const campos = (await repositorio.credenciales(conexionId)).map((una) => una.campo);
      await repositorio.borrarCredenciales(conexionId);
      await repositorio.cambiar(conexionId, { estado: 'cerrada' });
      await auditoria.registrar({
        recurso: RECURSO_DE_CONEXIONES,
        registroId: conexionId,
        accion: 'cerrar',
        anterior: { ...anterior, credencialesBorradas: campos },
      });
    });
  }

  private async exigirSinPendientes(operador: Operador, conexionId: string): Promise<void> {
    const { solicitudes } = this.dependencias;
    // Sin credenciales, lo que quedó a medias ya no se podría consultar.
    if ((await solicitudes.contarSinResolver(conexionId)) > 0) throw new ConexionConSolicitudesSinResolver();
    const rechazadas = await solicitudes.contarRechazadasSinResolver(conexionId);
    if (rechazadas === 0 || (await this.otraPuedeSustituirlas(operador, conexionId))) return;
    throw new ConexionConRechazadasSinResolver(rechazadas);
  }

  /** Otra conexión de operación activa, y ninguna forma de venta que siga mandando sus ventas a esta. */
  private async otraPuedeSustituirlas(operador: Operador, conexionId: string): Promise<boolean> {
    const { repositorio, formas } = this.dependencias;
    const hayOtra = (await repositorio.listar()).some(
      (una) => una.id !== conexionId && una.uso === 'operacion' && una.estado === 'activa',
    );
    return hayOtra && (await formas.de(operador, conexionId)).length === 0;
  }
}
