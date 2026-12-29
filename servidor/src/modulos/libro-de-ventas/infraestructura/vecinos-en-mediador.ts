import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import '../../core/contratos/cuentas-por-cobrar.contratos.js';
import '../../core/contratos/empresas.contratos.js';
import '../../core/contratos/terceros.contratos.js';
import type {
  DestinoDeDocumentoDeVenta,
  ResultadoDelAvisoDeAnulacion,
  DocumentoDeVentaParaDestino,
} from '../../core/contratos/libro-de-ventas.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import type { ModulosActivosDeLaCuenta } from '../../core/mediador/aplicacion/puertos/modulos-activos-de-la-cuenta.js';
import type { DatosDeLaEmpresaParaVentas, DestinosDeVenta } from '../aplicacion/puertos/puertos-de-documentos.js';
import type { CreadorDeClientes, PedidoDeClienteNuevo } from '../aplicacion/puertos/puertos-de-la-bandeja.js';
import { DESTINOS_DE_DOCUMENTO } from '../dominio/destino-del-documento.js';

/** El NIT de la empresa activa y su fecha de inicio los da Empresas (órdenes `obtener_datos_de_empresa` y `obtener_carga_inicial`). */
export class DatosDeLaEmpresaEnMediador implements DatosDeLaEmpresaParaVentas {
  async nit(operador: Operador): Promise<string | null> {
    const datos = await mediador.enviar(operador, 'empresas.obtener_datos_de_empresa', {
      empresaId: operador.empresaId,
    });
    return datos.nit;
  }

  async fechaDeInicio(operador: Operador): Promise<string | null> {
    const carga = await mediador.enviar(operador, 'empresas.obtener_carga_inicial', { empresaId: operador.empresaId });
    return carga.fechaDeInicio;
  }
}

const MODULO_DE_LA_CARTERA: DestinoDeDocumentoDeVenta = 'cuentas-por-cobrar';

/**
 * La clave del destino se lee de los módulos activos de la cuenta y la orden `<destino>.recibir_documento` va por el
 * mediador, dentro de la transacción en curso.
 */
export class DestinosDeVentaEnMediador implements DestinosDeVenta {
  constructor(private readonly modulosActivos: ModulosActivosDeLaCuenta) {}

  async activos({ cuentaId }: Operador): Promise<DestinoDeDocumentoDeVenta[]> {
    const activos = await this.modulosActivos.activosPara(cuentaId);
    return DESTINOS_DE_DOCUMENTO.filter((destino) => activos.has(destino));
  }

  async admitenNuevos(operador: Operador): Promise<boolean> {
    const activos = await this.activos(operador);
    if (!activos.includes(MODULO_DE_LA_CARTERA)) return false;
    const { admite } = await mediador.enviar(operador, 'cuentas-por-cobrar.admite_documentos_nuevos', {});
    return admite;
  }

  async compensacionReemplazaALaLiquidacion(operador: Operador): Promise<boolean> {
    if (!(await this.activos(operador)).includes(MODULO_DE_LA_CARTERA)) return false;
    const orden = 'cuentas-por-cobrar.compensacion_reemplaza_a_la_liquidacion';
    return (await mediador.enviar(operador, orden, {})).reemplaza;
  }

  async recibir(
    operador: Operador,
    destino: DestinoDeDocumentoDeVenta,
    documento: DocumentoDeVentaParaDestino,
  ): Promise<string[]> {
    const { avisos } = await mediador.enviar(operador, `${destino}.recibir_documento`, documento);
    return avisos;
  }

  async avisarPorAnular(
    operador: Operador,
    aviso: { documentoId: string; destino: DestinoDeDocumentoDeVenta | null; motivo: string },
  ): Promise<ResultadoDelAvisoDeAnulacion> {
    const resultado: ResultadoDelAvisoDeAnulacion = { avisos: [], quedoDineroAFavor: false };
    await mediador.avisar(operador, 'libro-de-ventas.documento_por_anular', { ...aviso, resultado });
    return resultado;
  }

  avisarPorEliminar(
    operador: Operador,
    aviso: { documentoId: string; destino: DestinoDeDocumentoDeVenta | null },
  ): Promise<void> {
    return mediador.avisar(operador, 'libro-de-ventas.documento_por_eliminar', aviso);
  }

  avisarRetencionPorAnular(
    operador: Operador,
    aviso: { retencionId: string; destino: DestinoDeDocumentoDeVenta; motivo: string },
  ): Promise<void> {
    return mediador.avisar(operador, 'libro-de-ventas.retencion_por_anular', aviso);
  }
}

/** Terceros crea el cliente del DTE sin duplicar el NIT (orden `terceros.crear_cliente_desde_dte`). */
export class CreadorDeClientesEnMediador implements CreadorDeClientes {
  async crear(operador: Operador, { nit, pedido, puedeCrearClientes }: PedidoDeClienteNuevo): Promise<string | null> {
    const respuesta = await mediador.enviar(operador, 'terceros.crear_cliente_desde_dte', {
      nit,
      puedeCrearClientes,
      tipoDePersona: pedido.tipoDePersona,
      nombres: pedido.tipoDePersona === 'individual' ? pedido.nombres : null,
      apellidos: pedido.tipoDePersona === 'individual' ? pedido.apellidos : null,
      razonSocial: pedido.tipoDePersona === 'juridica' ? pedido.razonSocial : null,
    });
    return respuesta?.clienteId ?? null;
  }
}
