import { anioConNumero } from '../../../../core/compartido/dominio/numero-con-anio.js';
import { AccesoDenegado } from '../../../../core/compartido/aplicacion/errores.js';
import {
  abrirDocumentoAdjunto,
  type DocumentoAdjuntoAbierto,
} from '../../../../core/compartido/aplicacion/documento-adjunto.js';
import type { DocumentoRevisado } from '../../../../core/compartido/aplicacion/documentos-protegidos.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { PERMISO_DE_TIPO } from '../../../dominio/reglas-de-movimientos.js';
import { operadorTienePermiso } from '../../exigir-permiso.js';
import {
  RECURSO_DE_MOVIMIENTOS,
  type DependenciasDeMovimientos,
} from '../../apoyo/movimientos/dependencias-de-movimientos.js';
import { CasoDeUsoConFuncion, exento, requiere } from '../../guardia-de-funciones.js';

/** Un comprobante recién subido: el que se manda como `fotoArchivoId` al registrar el movimiento. */
export interface ComprobanteSubido {
  archivoId: string;
}

/** Sube el comprobante (PDF o foto) de un movimiento que aún no existe; queda a nombre de los movimientos de caja. */
export class SubirComprobanteDeMovimiento extends CasoDeUsoConFuncion<
  { contenido: Buffer; nombre: string | null },
  ComprobanteSubido,
  DocumentoRevisado
> {
  readonly requisito = requiere('caja');

  constructor(private readonly dependencias: DependenciasDeMovimientos) {
    super(dependencias.guardia);
  }

  /**
   * Lo revisa el core (por lo que es, no por lo que diga el cliente) antes de abrir la transacción: la revisión es lenta
   * y usa su propia conexión.
   * @throws AccesoDenegado si el operador no puede registrar ningún tipo de movimiento.
   * @throws RevisionDePdfSaturada (429), o un error de PDF o de foto (400), si el core no acepta el archivo.
   */
  protected override async antesDeAbrir(
    operador: Operador,
    archivo: { contenido: Buffer; nombre: string | null },
  ): Promise<DocumentoRevisado> {
    await this.exigirQuePuedaRegistrar(operador);
    return this.dependencias.documentos.revisar(operador, archivo.contenido, archivo.nombre);
  }

  /** Lo guarda con dueño `cuentas-por-cobrar.movimientos`. */
  protected async correr(
    operador: Operador,
    _archivo: { contenido: Buffer; nombre: string | null },
    revisado: DocumentoRevisado,
  ): Promise<ComprobanteSubido> {
    const { documentos } = this.dependencias;
    const guardado = await documentos.guardarRevisado(operador, revisado, { recursoDueno: RECURSO_DE_MOVIMIENTOS });
    return { archivoId: guardado.id };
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
export class AbrirComprobanteDeMovimiento extends CasoDeUsoConFuncion<string, DocumentoAdjuntoAbierto> {
  readonly requisito = exento('Solo lee; no cambia nada');

  constructor(private readonly dependencias: DependenciasDeMovimientos) {
    super(dependencias.guardia);
  }

  /**
   * @throws RecursoNoEncontrado si el movimiento no existe o el operador no ve su caja.
   * @throws DocumentoAdjuntoInexistente si el movimiento no tiene comprobante.
   */
  protected async correr(operador: Operador, movimientoId: string): Promise<DocumentoAdjuntoAbierto> {
    const { consultas, documentos } = this.dependencias;
    const movimiento = await consultas.obtener(movimientoId);
    return abrirDocumentoAdjunto(documentos, {
      archivoId: movimiento.fotoArchivoId,
      recurso: RECURSO_DE_MOVIMIENTOS,
      nombre: `comprobante-${anioConNumero(movimiento.anioDeNumero, movimiento.numero)}`,
      descripcion: 'El movimiento no tiene comprobante.',
    });
  }
}
