import { DteEmitido } from '../../../dominio/bandeja/dte-emitido.js';
import type {
  EnlaceConLaBandeja,
  RepositorioDeDteEmitidos,
  SustitucionEnLaBandeja,
} from '../../puertos/puertos-de-la-bandeja.js';

/**
 * Lo que une la bandeja con el registro a mano. Registrar un documento con FEL pasa a `registrado` la fila con esa
 * autorización (también una descartada o bloqueada: el usuario decidió registrarla); anular o eliminar el documento
 * la devuelve a `pendiente`. Quien nunca importa no paga nada: no hay fila que enlazar. Corre dentro de la transacción
 * del documento, con la fila bloqueada. Una compra (factura especial emitida) no se vuelve a bloquear aquí: nunca llega
 * a un documento de venta.
 */
export class EnlaceDeLaBandeja implements EnlaceConLaBandeja {
  constructor(private readonly filas: RepositorioDeDteEmitidos) {}

  async enlazar(autorizacionFel: string, documentoId: string): Promise<void> {
    const fila = await this.filas.buscarPorAutorizacion(autorizacionFel, true);
    if (!fila || fila.estado === 'registrado') return;
    fila.registrar(documentoId);
    await this.filas.guardar(fila);
  }

  async sustituir(cambio: SustitucionEnLaBandeja): Promise<DteEmitido | null> {
    const { autorizacionAnterior, autorizacionNueva, documentoId } = cambio;
    const anterior = autorizacionAnterior ? await this.descartarRechazada(autorizacionAnterior, cambio) : null;
    await this.enlazar(autorizacionNueva, documentoId);
    return anterior;
  }

  private async descartarRechazada(autorizacion: string, { sustituta, por }: SustitucionEnLaBandeja) {
    const fila = await this.filas.buscarPorAutorizacion(autorizacion, true);
    if (!fila) return null;
    const antes = DteEmitido.reconstruir(fila.instantanea());
    fila.descartarPorSustitucion(sustituta, { por, en: new Date() });
    await this.filas.guardar(fila);
    return antes;
  }

  async soltar(documentoId: string): Promise<void> {
    const fila = await this.filas.buscarPorDocumento(documentoId, true);
    if (!fila) return;
    fila.devolverAPendiente();
    await this.filas.guardar(fila);
  }

  async soltarFacturaAfectada(documentoId: string): Promise<void> {
    await this.filas.quitarFacturaAfectada(documentoId);
  }
}
