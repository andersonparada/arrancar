import {
  montoCorregido,
  montoDelPago,
  type DocumentoPagable,
  type MontoDelPago,
} from '../../../dominio/calculo-de-pago.js';
import { NoHayNadaQueDevolver } from '../../../dominio/errores-de-pagos.js';
import type { PagoNuevo } from '../../puertos/puertos-de-pagos.js';
import type { PeticionDePago } from './anotador-de-pagos.js';

type Calculado = MontoDelPago &
  Pick<PagoNuevo, 'fecha' | 'movimientoBancarioId' | 'sinBancarizar'> & { mueveElGuardado: boolean };

/** El pago tal como se guarda. */
export function filaDelPago(peticion: PeticionDePago, { mueveElGuardado, ...calculado }: Calculado): PagoNuevo {
  const { datos, documentoId, sentido = 'pago', aclaracion } = peticion;
  return {
    ...calculado,
    ...{ conDineroGuardado: mueveElGuardado, conMovimientoGuardado: mueveElGuardado },
    ...{ documentoId, sentido, observacion: datos.observacion },
    forma: aclaracion?.porElContador ? 'contador' : datos.forma,
    medioDelTercero: datos.forma === 'propietario' ? datos.medioDelTercero : null,
    notaId: peticion.notaId ?? null,
    corrigeAId: peticion.corrigeAId ?? null,
    esAclaracion: aclaracion !== undefined,
  };
}

export function montoDe(documento: DocumentoPagable, peticion: PeticionDePago): MontoDelPago {
  const { sentido = 'pago', datos, aclaracion, corregido } = peticion;
  if (aclaracion) return aclaracion.monto;
  if (corregido) return sentido === 'pago' ? montoCorregido(documento, corregido, datos) : corregido;
  return sentido === 'pago' ? montoDelPago(documento, datos) : devolucionDe(documento);
}

/** Se devuelve completo lo que el proveedor debe. */
function devolucionDe(documento: DocumentoPagable): MontoDelPago {
  if (documento.saldo >= 0) throw new NoHayNadaQueDevolver();
  return { monto: -documento.saldo, retencionNoPracticada: 0, tratoDeLaRetencion: null };
}
