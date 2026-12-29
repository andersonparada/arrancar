import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import '../../core/contratos/empresas.contratos.js';
import type {
  AvisoParaLaDeclaracion,
  CifrasParaLaDeclaracion,
} from '../../core/contratos/libro-de-compras.contratos.js';
import '../../core/contratos/libro-de-compras.contratos.js';
import '../../core/contratos/terceros.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import type { CifrasDeVentasEnLaFoto } from '../dominio/periodos/foto-del-periodo.js';
import type { CifrasDeVentas } from '../aplicacion/puertos/cifras-de-ventas.js';
import type { IdentidadDeLaEmpresa } from '../aplicacion/puertos/consultas-del-libro.js';
import type {
  CreadorDeProveedores,
  PedidoDeProveedorNuevo,
  ProveedorDeLaBandeja,
} from '../aplicacion/puertos/puertos-de-la-bandeja.js';
import type {
  CompletadorDeDpi,
  CompletadorDeNit,
  DatosDeLaEmpresaParaDocumentos,
} from '../aplicacion/puertos/puertos-de-documentos.js';

/** El NIT de la empresa activa lo da Empresas (orden `empresas.obtener_datos_de_empresa`). */
export class DatosDeLaEmpresaEnMediador implements DatosDeLaEmpresaParaDocumentos {
  async nit(operador: Operador): Promise<string | null> {
    const datos = await mediador.enviar(operador, 'empresas.obtener_datos_de_empresa', {
      empresaId: operador.empresaId,
    });
    return datos.nit;
  }

  async fechaDeInicio(operador: Operador): Promise<string | null> {
    const carga = await mediador.enviar(operador, 'empresas.obtener_carga_inicial', {
      empresaId: operador.empresaId,
    });
    return carga.fechaDeInicio;
  }
}

/** Terceros pone el NIT al proveedor que no lo tiene (orden `terceros.completar_nit`). */
export class CompletadorDeNitEnMediador implements CompletadorDeNit {
  completar(operador: Operador, proveedorId: string, nit: string): Promise<void> {
    return mediador.enviar(operador, 'terceros.completar_nit', { proveedorId, nit });
  }
}

/** Terceros pone el CUI al proveedor que no lo tiene (orden `terceros.completar_dpi`). */
export class CompletadorDeDpiEnMediador implements CompletadorDeDpi {
  completar(operador: Operador, proveedorId: string, dpi: string): Promise<void> {
    return mediador.enviar(operador, 'terceros.completar_dpi', { proveedorId, dpi });
  }
}

/** El nombre y el NIT de la empresa que encabezan el libro (orden `empresas.obtener_datos_de_empresa`). */
export class IdentidadDeLaEmpresaEnMediador implements IdentidadDeLaEmpresa {
  async datos(operador: Operador): Promise<{ nombre: string; nit: string | null }> {
    const { nombre, nit } = await mediador.enviar(operador, 'empresas.obtener_datos_de_empresa', {
      empresaId: operador.empresaId,
    });
    return { nombre, nit };
  }
}

/** Terceros crea el proveedor del DTE sin duplicar el NIT (orden `terceros.crear_proveedor_desde_dte`). */
export class CreadorDeProveedoresEnMediador implements CreadorDeProveedores {
  crear(operador: Operador, pedido: PedidoDeProveedorNuevo): Promise<ProveedorDeLaBandeja> {
    return mediador.enviar(operador, 'terceros.crear_proveedor_desde_dte', pedido);
  }
}

/** Libro de compras pregunta a todos las cifras de ventas del período; responden solo los módulos activos. */
export class CifrasDeVentasEnMediador implements CifrasDeVentas {
  async delPeriodo(operador: Operador, periodo: string): Promise<CifrasDeVentasEnLaFoto[]> {
    const respuestas = await this.preguntar(operador, periodo);
    // Sin los avisos: la foto se guarda para siempre y solo lleva cifras.
    return respuestas
      .filter(({ cifras }) => cifras.length > 0)
      .map(({ modulo, clave, cifras }) => ({ modulo, clave, cifras }));
  }

  async avisosDelPeriodo(operador: Operador, periodo: string): Promise<AvisoParaLaDeclaracion[]> {
    const respuestas = await this.preguntar(operador, periodo);
    return respuestas.flatMap((respuesta) => respuesta.avisos ?? []);
  }

  private async preguntar(operador: Operador, periodo: string): Promise<CifrasParaLaDeclaracion[]> {
    const respuestas = await mediador.preguntarATodos(operador, 'libro-de-compras.cifras_para_la_declaracion', {
      periodo,
    });
    return respuestas.map(({ respuesta }) => respuesta);
  }
}
