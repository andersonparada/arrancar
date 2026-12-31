import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { PedidoDeEmision } from '../../../../core/contratos/facturacion-fel-ordenes.contratos.js';
import { VERSION_DEL_CATALOGO } from '../../../dominio/catalogo-de-la-sat/catalogo.js';
import { ConexionNoDisponible, exigirEstado, TIPOS_DE_NOTA, type Conexion } from '../../../dominio/conexion.js';
import { NitQueNoCoincide, SolicitudEnCurso } from '../../../dominio/solicitud/errores.js';
import { huellaDe, type PreparadorDeDocumento } from '../../preparar-documento.js';
import type { DespertadorDelEnvio } from '../../puertos/despertador-del-envio.js';
import type { RepositorioDeConexiones } from '../../puertos/repositorio-de-conexiones.js';
import type { RepositorioDeSolicitudes } from '../../puertos/repositorio-de-solicitudes.js';
import type { NitDeLaEmpresa } from '../../puertos/servicios-de-conexion.js';

interface Dependencias {
  unidadDeTrabajo: UnidadDeTrabajo;
  solicitudes: RepositorioDeSolicitudes;
  conexiones: Pick<RepositorioDeConexiones, 'consultar'>;
  nit: NitDeLaEmpresa;
  preparador: PreparadorDeDocumento;
  despertador: DespertadorDelEnvio;
}

/** Encola la certificación dentro de la transacción del dueño; no llama al certificador. */
export class SolicitarEmision {
  constructor(private readonly dependencias: Dependencias) {}

  /** Pedir dos veces lo mismo devuelve la misma solicitud. */
  ejecutar(operador: Operador, pedido: PedidoDeEmision): Promise<{ solicitudId: string }> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      // La que la SAT rechazó deja de contar como viva: esta es la que la sustituye.
      if (pedido.reemplazaAId) await this.dependencias.solicitudes.marcarSustituida(pedido.reemplazaAId);
      const anterior = await this.yaPedida(pedido);
      if (anterior) return { solicitudId: anterior };
      const conexion = await this.exigirConexionDeOperacion(pedido, await this.sustituyeUnaRechazada(pedido));
      const preparado = await this.preparar(pedido, conexion);
      return { solicitudId: await this.encolar(pedido, preparado) };
    });
  }

  /** Lo mismo que se comprueba al pedirla, sin encolar nada. */
  revisar(operador: Operador, pedido: PedidoDeEmision): Promise<void> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      await this.preparar(pedido, await this.exigirConexionDeOperacion(pedido));
    });
  }

  private preparar(pedido: PedidoDeEmision, conexion: Conexion) {
    const { documento, topeDeConsumidorFinalCentavos, notaAConsumidorFinal } = pedido;
    const porPreparar = { documento, conexion, topeDeConsumidorFinalCentavos, notaAConsumidorFinal };
    return this.dependencias.preparador.preparar(porPreparar);
  }

  private async yaPedida({ recurso, documentoId, documento }: PedidoDeEmision): Promise<string | null> {
    const dueno = { recursoDueno: recurso, documentoDuenoId: documentoId, operacion: 'emitir' as const };
    const viva = await this.dependencias.solicitudes.viva(dueno);
    if (!viva) return null;
    if (viva.huellaDelDocumento === huellaDe(documento)) return viva.id;
    throw new SolicitudEnCurso('Ese documento ya tiene una factura en trámite con otros datos.');
  }

  private sustituyeUnaRechazada({ recurso, documentoId }: PedidoDeEmision): Promise<boolean> {
    const dueno = { recursoDueno: recurso, documentoDuenoId: documentoId, operacion: 'emitir' as const };
    return this.dependencias.solicitudes.hayRechazadaPorLaSat(dueno);
  }

  private async exigirConexionDeOperacion(
    { conexionId, documento }: PedidoDeEmision,
    sustituye = false,
  ): Promise<Conexion> {
    const conexion = await this.dependencias.conexiones.consultar(conexionId);
    if (!conexion || conexion.uso !== 'operacion') {
      throw new ConexionNoDisponible('Esa conexión con el certificador no sirve para facturar.');
    }
    // Las notas de lo que certificó una conexión retirada salen por ella (N4), y la que sustituye a una rechazada.
    const tambienRetirada = sustituye || TIPOS_DE_NOTA.includes(documento.tipoDte);
    exigirEstado(conexion, tambienRetirada ? ['activa', 'solo_consulta'] : ['activa'], 'usar para facturar');
    const nit = await this.dependencias.nit.obtener();
    if (nit !== conexion.nitDelEmisor || documento.emisor.nit !== nit) throw new NitQueNoCoincide();
    return conexion;
  }

  private encolar(
    { recurso, documentoId, conexionId, documento, reemplazaAId }: PedidoDeEmision,
    { xml, frases, huella }: Awaited<ReturnType<PreparadorDeDocumento['preparar']>>,
  ): Promise<string> {
    const nueva = {
      conexionId,
      operacion: 'emitir' as const,
      clase: 'documento' as const,
      recursoDueno: recurso,
      documentoDuenoId: documentoId,
      tipoDte: documento.tipoDte,
      huellaDelDocumento: huella,
      versionDelCatalogo: VERSION_DEL_CATALOGO,
      emitidoEn: new Date(documento.emitidoEn),
      reemplazaAId: reemplazaAId ?? null,
    };
    this.dependencias.despertador.despertar();
    return this.dependencias.solicitudes.crear(nueva, { documento, xmlEnviado: xml, frases });
  }
}
