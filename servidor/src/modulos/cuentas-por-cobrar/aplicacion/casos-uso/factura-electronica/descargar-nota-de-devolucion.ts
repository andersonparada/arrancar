import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { ArchivoDeFactura } from '../../../../core/contratos/facturacion-fel-ordenes.contratos.js';
import { CasoDeUsoConFuncion, exento, type GuardiaDeFunciones } from '../../guardia-de-funciones.js';
import type { NotasDeDevoluciones, VentasConCertificadorLeidas } from '../../puertos/puertos-de-factura-electronica.js';
import type { TramitesFel } from '../../puertos/puertos-de-tramites-fel.js';

export interface PedidoDeNota {
  ventaId: string;
  tramiteId: string;
  tipo: 'pdf' | 'xml';
}

interface Dependencias {
  guardia: GuardiaDeFunciones;
  ventas: VentasConCertificadorLeidas;
  tramites: Pick<TramitesFel, 'conNotaDeLaVenta'>;
  notas: NotasDeDevoluciones;
}

export class DescargarNotaDeDevolucion extends CasoDeUsoConFuncion<PedidoDeNota, ArchivoDeFactura> {
  readonly requisito = exento('Solo lee; no cambia nada');

  constructor(private readonly dependencias: Dependencias) {
    super(dependencias.guardia);
  }

  /** @throws RecursoNoEncontrado si no ve la venta, la nota no es de ella o el archivo no está. */
  protected async correr(operador: Operador, { ventaId, tramiteId, tipo }: PedidoDeNota): Promise<ArchivoDeFactura> {
    const { ventas, tramites, notas } = this.dependencias;
    if (!(await ventas.leer(ventaId))) throw new RecursoNoEncontrado('La venta');
    const suyas = await tramites.conNotaDeLaVenta(ventaId);
    if (!suyas.some(({ id }) => id === tramiteId)) throw new RecursoNoEncontrado('La nota');
    const archivo = await notas.archivoDeLaNota(operador, tramiteId, tipo);
    if (!archivo) throw new RecursoNoEncontrado('El archivo de la nota');
    return archivo;
  }
}
