import type { Auditoria } from '../../../../../core/compartido/aplicacion/auditoria.js';
import { auditarCambioDeEstado } from '../../../../../core/compartido/aplicacion/auditoria.js';
import type { FormaQueCertifica } from '../../../../../core/contratos/facturacion-fel-cambio.contratos.js';
import type { RepositorioFormasConCertificador } from '../../../puertos/puertos-de-formas-con-certificador.js';

/** Lo que pasa con las formas de venta cuando la empresa cambia de certificador o lo deja (FEL-C14). */
export class FormasAlCambiarDeCertificador {
  constructor(
    private readonly dependencias: {
      formas: Pick<
        RepositorioFormasConCertificador,
        'listar' | 'cambiarConexion' | 'cambiarEstado' | 'contarPedidosSinEntregar'
      >;
      auditoria: Auditoria;
    },
  ) {}

  async queCertificanCon(conexionId: string): Promise<FormaQueCertifica[]> {
    const formas = await this.deLaConexion(conexionId);
    return formas.map(({ nombre, tipoDte, activa }) => ({ nombre, tipoDte, activa }));
  }

  pedidosSinEntregar(conexionId: string): Promise<number> {
    return this.dependencias.formas.contarPedidosSinEntregar(conexionId);
  }

  /** Todas juntas, activas o no. */
  async pasar({ anteriorId, nuevaId }: { anteriorId: string; nuevaId: string }): Promise<void> {
    for (const forma of await this.deLaConexion(anteriorId)) {
      await this.dependencias.formas.cambiarConexion(forma.id, nuevaId);
      await this.dependencias.auditoria.registrar({
        ...{ recurso: 'cuentas-por-cobrar.formas', registroId: forma.id, accion: 'configurar' },
        anterior: forma,
      });
    }
  }

  async inactivar(conexionId: string): Promise<void> {
    const { formas, auditoria } = this.dependencias;
    for (const forma of (await this.deLaConexion(conexionId)).filter(({ activa }) => activa)) {
      await formas.cambiarEstado(forma.id, false);
      await auditarCambioDeEstado(auditoria, {
        ...{ recurso: 'cuentas-por-cobrar.formas', registroId: forma.id, anterior: forma },
        ...{ activoAntes: true, activoDespues: false },
      });
    }
  }

  private async deLaConexion(conexionId: string) {
    return (await this.dependencias.formas.listar()).filter((forma) => forma.conexionId === conexionId);
  }
}
