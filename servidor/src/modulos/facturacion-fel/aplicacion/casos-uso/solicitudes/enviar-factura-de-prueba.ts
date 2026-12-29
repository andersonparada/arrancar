import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { DocumentoNeutral } from '../../../../core/contratos/facturacion-fel.contratos.js';
import { VERSION_DEL_CATALOGO } from '../../../dominio/catalogo-de-la-sat/catalogo.js';
import { admiteFacturaDePrueba, ConexionNoDisponible, exigirEstado, type Conexion } from '../../../dominio/conexion.js';
import { facturaDePrueba } from '../../../dominio/solicitud/factura-de-prueba.js';
import { exigirConexion } from '../../acceso-de-la-conexion.js';
import type { PreparadorDeDocumento } from '../../preparar-documento.js';
import type { DespertadorDelEnvio } from '../../puertos/despertador-del-envio.js';
import type { HistorialFiscal } from '../../puertos/historial-fiscal.js';
import type { RepositorioDeConexiones } from '../../puertos/repositorio-de-conexiones.js';
import type { RepositorioDeSolicitudes } from '../../puertos/repositorio-de-solicitudes.js';
import type { CertificadoresDisponibles, NitDeLaEmpresa } from '../../puertos/servicios-de-conexion.js';

interface Dependencias {
  unidadDeTrabajo: UnidadDeTrabajo;
  solicitudes: RepositorioDeSolicitudes;
  conexiones: RepositorioDeConexiones;
  certificadores: Pick<CertificadoresDisponibles, 'de'>;
  nit: NitDeLaEmpresa;
  nombreDeLaEmpresa: () => Promise<string>;
  historial: HistorialFiscal;
  preparador: PreparadorDeDocumento;
  despertador: DespertadorDelEnvio;
  /** La fecha y hora de ahora en Guatemala. */
  ahora: () => Date;
}

interface Pedido {
  conexionId: string;
  codigoDeEstablecimiento: number;
}

const enGuatemala = (fecha: Date) => `${new Date(fecha.getTime() - 6 * 3_600_000).toISOString().slice(0, 19)}-06:00`;

/** Comprueba la conexión real en su ambiente de pruebas: no deja nada más que la solicitud. */
export class EnviarFacturaDePrueba {
  constructor(private readonly dependencias: Dependencias) {}

  ejecutar(operador: Operador, pedido: Pedido): Promise<{ solicitudId: string }> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const conexion = await this.exigirConexionDePruebas(pedido.conexionId);
      const documento = await this.documento(pedido);
      const preparado = await this.dependencias.preparador.preparar({
        documento,
        conexion,
        topeDeConsumidorFinalCentavos: 250_000,
      });
      this.dependencias.despertador.despertar();
      const solicitudId = await this.encolar(conexion, documento, preparado);
      return { solicitudId };
    });
  }

  private encolar(
    { id }: Conexion,
    documento: DocumentoNeutral,
    { xml, frases, huella }: Awaited<ReturnType<PreparadorDeDocumento['preparar']>>,
  ): Promise<string> {
    const nueva = {
      conexionId: id,
      operacion: 'emitir' as const,
      clase: 'prueba' as const,
      recursoDueno: null,
      documentoDuenoId: null,
      tipoDte: documento.tipoDte,
      huellaDelDocumento: huella,
      versionDelCatalogo: VERSION_DEL_CATALOGO,
      emitidoEn: new Date(documento.emitidoEn),
    };
    return this.dependencias.solicitudes.crear(nueva, { documento, xmlEnviado: xml, frases });
  }

  /** Sin direcciones distintas para pruebas, una «prueba» podría certificarse de verdad. */
  private async exigirConexionDePruebas(conexionId: string): Promise<Conexion> {
    const { conexiones, certificadores } = this.dependencias;
    const conexion = await exigirConexion(conexiones, conexionId);
    exigirEstado(conexion, ['borrador', 'activa', 'solo_consulta'], 'probar');
    const separa = certificadores.de(conexion.certificador)?.capacidades.separaAmbientes;
    if (!admiteFacturaDePrueba(conexion, separa)) {
      throw new ConexionNoDisponible(
        'La factura de prueba solo sale por una conexión de pruebas de un certificador con dirección de pruebas aparte.',
      );
    }
    return conexion;
  }

  private async documento({ codigoDeEstablecimiento }: Pedido): Promise<DocumentoNeutral> {
    const { nit, nombreDeLaEmpresa, historial, ahora } = this.dependencias;
    const emitidoEn = enGuatemala(ahora());
    const fiscal = await historial.delDia(emitidoEn.slice(0, 10));
    return facturaDePrueba({
      nit: (await nit.obtener()) ?? '',
      nombre: await nombreDeLaEmpresa(),
      regimenIva: fiscal?.regimenIva ?? '',
      codigoDeEstablecimiento,
      emitidoEn,
    });
  }
}
