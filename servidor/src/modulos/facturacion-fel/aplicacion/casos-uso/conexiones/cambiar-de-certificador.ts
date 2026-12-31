import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { FormaQueCertifica } from '../../../../core/contratos/facturacion-fel-cambio.contratos.js';
import { ConexionNoDisponible, exigirEstado, type Conexion } from '../../../dominio/conexion.js';
import { exigirConexion } from '../../acceso-de-la-conexion.js';
import type { FormasDeLasConexiones, SolicitudesDeUnaConexion } from '../../puertos/cambio-de-certificador.js';
import type { DespertadorDelEnvio } from '../../puertos/despertador-del-envio.js';
import type { CertificadoresDisponibles } from '../../puertos/servicios-de-conexion.js';
import { RECURSO_DE_CONEXIONES, type DependenciasDeConexion } from './dependencias.js';

export type DependenciasDeCambio = DependenciasDeConexion & {
  formas: FormasDeLasConexiones;
  solicitudes: SolicitudesDeUnaConexion;
  certificadores: CertificadoresDisponibles;
  despertador: DespertadorDelEnvio;
};

export interface DestinoDelCambio {
  id: string;
  nombre: string;
  /** Los tipos de factura de las formas activas que ese certificador no emite. */
  noEmite: string[];
  /** Facturas sin enviar que pasarían a esa conexión. */
  pasan: number;
}

/** Lo que hay que saber antes de cambiar de certificador o volver al portal. */
export interface SituacionDelCambio {
  formas: FormaQueCertifica[];
  /** Pedidas y sin terminar de certificar con esta conexión. */
  sinResolver: number;
  destinos: DestinoDelCambio[];
  /** Con certificador y sin entregar: no se puede volver al portal con ellos. */
  pedidosSinEntregar: number;
}

/** Solo una conexión de operación que certifica o certificó tiene algo que dejar. */
async function exigirLaQueSeDeja({ repositorio }: DependenciasDeCambio, conexionId: string): Promise<Conexion> {
  const conexion = await exigirConexion(repositorio, conexionId);
  if (conexion.uso !== 'operacion') throw new ConexionNoDisponible('Por una conexión de pruebas no se vende.');
  exigirEstado(conexion, ['activa', 'solo_consulta'], 'dejar de usar');
  return conexion;
}

const tiposDe = ({ certificadores }: DependenciasDeCambio, { certificador }: Conexion): readonly string[] =>
  certificadores.de(certificador)?.capacidades.tiposDte ?? [];

const noEmitidos = (formas: readonly FormaQueCertifica[], tipos: readonly string[]): string[] => [
  ...new Set(formas.filter((forma) => forma.activa && !tipos.includes(forma.tipoDte)).map((forma) => forma.tipoDte)),
];

const esDestino = (una: Conexion, anteriorId: string) =>
  una.id !== anteriorId && una.uso === 'operacion' && una.estado === 'activa';

export class ConsultarCambioDeCertificador {
  constructor(private readonly dependencias: DependenciasDeCambio) {}

  ejecutar(operador: Operador, { conexionId }: { conexionId: string }): Promise<SituacionDelCambio> {
    const { unidadDeTrabajo, repositorio, formas, solicitudes } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await exigirLaQueSeDeja(this.dependencias, conexionId);
      const usadas = await formas.de(operador, conexionId);
      const destinos: DestinoDelCambio[] = [];
      for (const una of (await repositorio.listar()).filter((otra) => esDestino(otra, conexionId))) {
        const tipos = tiposDe(this.dependencias, una);
        const pasan = await solicitudes.porPasar(conexionId, tipos);
        destinos.push({ id: una.id, nombre: una.nombre, noEmite: noEmitidos(usadas, tipos), pasan });
      }
      const sinResolver = await solicitudes.contarSinResolver(conexionId);
      const pedidosSinEntregar = await formas.pedidosSinEntregar(operador, conexionId);
      return { formas: usadas, sinResolver, destinos, pedidosSinEntregar };
    });
  }
}

/** Las formas y lo nunca enviado pasan a la nueva; la anterior queda para consultar, anular y emitir sus notas. */
export class ReemplazarConexion {
  constructor(private readonly dependencias: DependenciasDeCambio) {}

  /** @throws ConexionNoDisponible si la nueva no está activa o no emite lo que se vende. */
  async ejecutar(operador: Operador, { conexionId, nuevaId }: { conexionId: string; nuevaId: string }): Promise<void> {
    const { unidadDeTrabajo, repositorio, formas, solicitudes, auditoria, despertador } = this.dependencias;
    await unidadDeTrabajo.ejecutar(operador, async () => {
      const anterior = await exigirLaQueSeDeja(this.dependencias, conexionId);
      const tipos = await this.exigirNueva(operador, { anterior, nuevaId });
      await repositorio.cambiar(conexionId, { estado: 'solo_consulta' });
      await formas.reemplazada(operador, { anteriorId: conexionId, nuevaId });
      const pasadas = await solicitudes.pasar({ anteriorId: conexionId, nuevaId, tiposDte: tipos });
      await auditoria.registrar({
        ...{ recurso: RECURSO_DE_CONEXIONES, registroId: conexionId, accion: 'configurar' },
        anterior: { ...anterior, reemplazadaPor: nuevaId, facturasQuePasaron: pasadas },
      });
    });
    despertador.despertar();
  }

  private async exigirNueva(
    operador: Operador,
    { anterior, nuevaId }: { anterior: Conexion; nuevaId: string },
  ): Promise<readonly string[]> {
    const nueva = await exigirConexion(this.dependencias.repositorio, nuevaId);
    if (!esDestino(nueva, anterior.id)) {
      throw new ConexionNoDisponible('Elija otra conexión de operación que ya esté activa.');
    }
    const tipos = tiposDe(this.dependencias, nueva);
    const faltan = noEmitidos(await this.dependencias.formas.de(operador, anterior.id), tipos);
    if (faltan.length > 0) {
      throw new ConexionNoDisponible(
        `El certificador de «${nueva.nombre}» no emite ${faltan.join(', ')}: inactive esas formas de venta o elija otra conexión.`,
      );
    }
    return tipos;
  }
}

/** Ya no se vende con certificador; lo ya pedido termina de certificarse y sus notas salen por aquí. */
export class VolverAlPortal {
  constructor(private readonly dependencias: DependenciasDeCambio) {}

  /** @throws ConexionNoDisponible si quedan pedidos sin entregar: después ya no se podría pedir su factura. */
  ejecutar(operador: Operador, { conexionId }: { conexionId: string }): Promise<void> {
    const { unidadDeTrabajo, repositorio, formas, auditoria } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const anterior = await exigirLaQueSeDeja(this.dependencias, conexionId);
      await this.exigirSinPedidos(operador, conexionId);
      await repositorio.cambiar(conexionId, { estado: 'solo_consulta' });
      await formas.abandonada(operador, { conexionId });
      await auditoria.registrar({
        ...{ recurso: RECURSO_DE_CONEXIONES, registroId: conexionId, accion: 'inactivar' },
        anterior: { ...anterior, volvioAlPortal: true },
      });
    });
  }

  private async exigirSinPedidos(operador: Operador, conexionId: string): Promise<void> {
    if ((await this.dependencias.formas.pedidosSinEntregar(operador, conexionId)) === 0) return;
    throw new ConexionNoDisponible(
      'Hay pedidos con certificador sin entregar: entréguelos o anúlelos antes de volver al portal.',
    );
  }
}
