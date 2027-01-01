import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import '../../core/contratos/cuentas-por-pagar.contratos.js';
import type { DocumentoParaDestino } from '../../core/contratos/libro-de-compras.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import type { ModulosActivosDeLaCuenta } from '../../core/mediador/aplicacion/puertos/modulos-activos-de-la-cuenta.js';
import type {
  AvisoDeAnulacion,
  AvisoDeBaja,
  DestinosDeDocumentos,
} from '../aplicacion/puertos/puertos-de-documentos.js';
import { destinosOfrecidos, type DestinoDeDocumento } from '../dominio/destinos-de-documento.js';
import type { ComprasPagadas } from '../aplicacion/puertos/puertos-de-pagos.js';

/**
 * Los destinos son módulos que dependen de este: sus claves se leen de los módulos activos de la cuenta y la orden
 * `<destino>.recibir_documento` va por el mediador, dentro de la transacción en curso. Cada destino que se instale
 * declara su orden en `core/contratos/<destino>.contratos.ts`; todas llevan los mismos datos.
 */
export class DestinosDeDocumentosEnMediador implements DestinosDeDocumentos {
  constructor(
    private readonly modulosActivos: ModulosActivosDeLaCuenta,
    private readonly comprasPagadas: ComprasPagadas,
  ) {}

  async activos(operador: Operador): Promise<DestinoDeDocumento[]> {
    const activos = await this.modulosActivos.activosPara(operador.cuentaId);
    return destinosOfrecidos(activos, await this.comprasPagadas.activas(operador));
  }

  async atiende({ cuentaId }: Operador, destino: DestinoDeDocumento): Promise<boolean> {
    return destino === 'libro-de-compras' || (await this.modulosActivos.activosPara(cuentaId)).has(destino);
  }

  async recibir(operador: Operador, destino: DestinoDeDocumento, documento: DocumentoParaDestino): Promise<string[]> {
    // El libro no se manda nada a sí mismo: el pago lo anota quien registra.
    if (destino === 'libro-de-compras') return [];
    // Solo `cuentas-por-pagar` está declarada hoy; las demás se agregan con su módulo y comparten estos datos.
    const { avisos } = await mediador.enviar(
      operador,
      `${destino}.recibir_documento` as 'cuentas-por-pagar.recibir_documento',
      documento,
    );
    return avisos;
  }

  avisarPorAnular(operador: Operador, aviso: AvisoDeAnulacion): Promise<void> {
    return mediador.avisar(operador, 'libro-de-compras.documento_por_anular', aviso);
  }

  avisarPorEliminar(operador: Operador, aviso: AvisoDeBaja): Promise<void> {
    return mediador.avisar(operador, 'libro-de-compras.documento_por_eliminar', aviso);
  }
}
