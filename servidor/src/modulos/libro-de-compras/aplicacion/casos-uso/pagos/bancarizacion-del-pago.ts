import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { avisoDeBancarizacion, type AvisoDeCompraPagada } from '../../../dominio/bancarizacion-de-compra-pagada.js';
import type { DocumentoPagable } from '../../../dominio/calculo-de-pago.js';
import { FaltaElMedioDelPago } from '../../../dominio/errores-de-pagos.js';
import type { FormaDePago, MedioDelTercero } from '../../../dominio/pago-de-documento.js';
import type {
  BloqueoDeBancarizacion,
  EfectosFiscalesDeDocumentos,
  PagadoAlProveedor,
  UmbralDeBancarizacion,
} from '../../puertos/puertos-de-bancarizacion.js';

export interface PiezasDeBancarizacion {
  bloqueo: BloqueoDeBancarizacion;
  umbral: UmbralDeBancarizacion;
  pagado: PagadoAlProveedor;
  efectos: EfectosFiscalesDeDocumentos;
}

export interface PagoPorMirar {
  documento: DocumentoPagable;
  fecha: string;
  forma: FormaDePago;
  medio: MedioDelTercero | null;
}

/** La bancarización de un pago ya hecho: toma el turno del proveedor y suma lo pagado en el mes por todos los módulos. */
export class BancarizacionDelPago {
  constructor(private readonly piezas: PiezasDeBancarizacion) {}

  /** @throws FaltaElMedioDelPago si desde el límite puso el dinero el dueño o un socio y no se dice cómo. */
  async mirar(operador: Operador, pago: PagoPorMirar): Promise<AvisoDeCompraPagada> {
    const { documento, fecha, forma, medio } = pago;
    await this.piezas.bloqueo.bloquear(documento.proveedorId);
    const mes = `${fecha.slice(0, 7)}-01`;
    const delMes = await this.piezas.pagado.delMes(operador, documento.proveedorId, mes);
    const efectivoAntes = delMes.reduce((suma, r) => suma + r.efectivoCentavos, 0);
    const pagadoAntes = delMes.reduce((suma, r) => suma + r.bancarizadoCentavos, efectivoAntes);
    const monto = documento.totalConNotas;
    const umbral = await this.piezas.umbral.centavos(operador);
    if (forma === 'propietario' && medio === null && pagadoAntes + monto >= umbral) throw new FaltaElMedioDelPago();
    const efecto = (await this.piezas.efectos.de([documento.id])).get(documento.id) ?? null;
    return avisoDeBancarizacion({ forma, medio, pagadoAntes, efectivoAntes, monto, umbral, efecto });
  }
}
