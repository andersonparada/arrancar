import { AccesoDenegado } from '../../../../core/compartido/aplicacion/errores.js';
import {
  abrirDocumentoAdjunto,
  type DocumentoAdjuntoAbierto,
} from '../../../../core/compartido/aplicacion/documento-adjunto.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { PERMISO_DE_TIPO } from '../../../dominio/reglas-de-movimientos.js';
import { operadorTienePermiso } from '../../exigir-permiso.js';
import { RECURSO_DE_MOVIMIENTOS, type DependenciasDeMovimientos } from './dependencias-de-movimientos.js';

/** Un comprobante recién subido: el que se manda como `fotoArchivoId` al registrar el movimiento. */
export interface ComprobanteSubido {
  archivoId: string;
}

/** Sube el comprobante (PDF o foto) de un movimiento que aún no existe; queda a nombre de los movimientos de caja. */
export class SubirComprobanteDeMovimiento {
  constructor(private readonly dependencias: DependenciasDeMovimientos) {}

  /**
   * Lo revisa el core (por lo que es, no por lo que diga el cliente) y lo guarda con dueño `cuentas-por-cobrar.movimientos`.
   * @throws AccesoDenegado si el operador no puede registrar ningún tipo de movimiento.
   * @throws RevisionDePdfSaturada (429), o un error de PDF o de foto (400), si el core no acepta el archivo.
   */
  async ejecutar(
    operador: Operador,
    archivo: { contenido: Buffer; nombre: string | null },
  ): Promise<ComprobanteSubido> {
    const { unidadDeTrabajo, documentos } = this.dependencias;
    await this.exigirQuePuedaRegistrar(operador);
    const revisado = await documentos.revisar(operador, archivo.contenido, archivo.nombre);
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const guardado = await documentos.guardarRevisado(operador, revisado, { recursoDueno: RECURSO_DE_MOVIMIENTOS });
      return { archivoId: guardado.id };
    });
  }

  private async exigirQuePuedaRegistrar(operador: Operador): Promise<void> {
    const { permisosDeUsuario } = this.dependencias;
    for (const permiso of Object.values(PERMISO_DE_TIPO)) {
      if (await operadorTienePermiso(permisosDeUsuario, operador, permiso)) return;
    }
    throw new AccesoDenegado();
  }
}

/** Abre el comprobante de un movimiento, solo por la ruta del módulo y con el permiso de ver. */
export class AbrirComprobanteDeMovimiento {
  constructor(private readonly dependencias: DependenciasDeMovimientos) {}

  /**
   * @throws RecursoNoEncontrado si el movimiento no existe o el operador no ve su caja.
   * @throws DocumentoAdjuntoInexistente si el movimiento no tiene comprobante.
   */
  ejecutar(operador: Operador, movimientoId: string): Promise<DocumentoAdjuntoAbierto> {
    const { unidadDeTrabajo, consultas, documentos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const movimiento = await consultas.obtener(movimientoId);
      return abrirDocumentoAdjunto(documentos, {
        archivoId: movimiento.fotoArchivoId,
        recurso: RECURSO_DE_MOVIMIENTOS,
        nombre: `comprobante-${movimiento.anioDeNumero}-${movimiento.numero}`,
        descripcion: 'El movimiento no tiene comprobante.',
      });
    });
  }
}
