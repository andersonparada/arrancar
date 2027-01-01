import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { DocumentoPagable } from '../../../dominio/calculo-de-pago.js';
import { FaltaContestarSiSePago, FaltaDecirQuePasoConElDinero } from '../../../dominio/errores-de-pagos.js';
import type { DocumentoDto } from '../../dto/documento.dto.js';
import type { SolicitudSinResolver } from '../../dto/solicitud-de-documento.js';
import type { RepositorioDePagos } from '../../puertos/puertos-de-pagos.js';
import type { AnotadorDePagos } from '../pagos/anotador-de-pagos.js';

/** Lo que las filas ya revisadas tomaron de cada movimiento de Bancos, en centavos. */
export type ApartadosDeMovimientos = Map<string, number>;

export interface FilaPorRevisar {
  solicitud: SolicitudSinResolver;
  /** El documento calculado por la vista previa, sin guardar. */
  documento: DocumentoDto;
  apartados: ApartadosDeMovimientos;
}

interface Dependencias {
  anotador: AnotadorDePagos;
  pagos: RepositorioDePagos;
}

/** Dice de una fila de la bandeja lo que el registro rechazaría de su pago, con las reglas del registro a mano. */
export class RevisorDePagoDeLaFila {
  constructor(private readonly dependencias: Dependencias) {}

  /**
   * @returns los avisos del pago (bancarización).
   * @throws FaltaContestarSiSePago, FaltaDecirQuePasoConElDinero y las reglas de `AnotadorDePagos`.
   */
  async revisar(operador: Operador, fila: FilaPorRevisar): Promise<string[]> {
    const { destino, pago } = fila.solicitud;
    if (destino !== 'libro-de-compras') return [];
    if (fila.documento.tipo === 'nota_de_credito') return this.revisarNota(fila);
    if (!pago) throw new FaltaContestarSiSePago();
    if (pago.situacion === 'pendiente') return [];
    const apartadoDelMovimiento = fila.apartados.get(pago.movimientoBancarioId ?? '') ?? 0;
    const documento = pagableDe(fila.documento);
    const peticion = { documentoId: documento.id, datos: pago, apartadoDelMovimiento };
    const { avisos, movimiento, nuevo } = await this.dependencias.anotador.ensayar(operador, peticion, documento);
    if (movimiento) fila.apartados.set(movimiento.movimientoId, apartadoDelMovimiento + nuevo.monto);
    return avisos;
  }

  /** La bandeja no pregunta qué pasó con el dinero: una nota que deja debiendo al proveedor va por el formulario. */
  private async revisarNota({ solicitud, documento }: FilaPorRevisar): Promise<string[]> {
    const facturaId = documento.documentoAfectadoId;
    const factura = facturaId ? await this.dependencias.pagos.bloquearDocumento(facturaId) : null;
    if (factura && !solicitud.dinero && factura.saldo < aCentavos(documento.totales.total)) {
      throw new FaltaDecirQuePasoConElDinero();
    }
    return [];
  }
}

/** El documento calculado, como si ya debiera su neto; el id es de mentira porque no existe todavía. */
function pagableDe(documento: DocumentoDto): DocumentoPagable {
  const total = aCentavos(documento.totales.total);
  const retenido = (impuesto: 'iva' | 'isr') =>
    documento.retenciones
      .filter((retencion) => retencion.impuesto === impuesto)
      .reduce((suma, { monto }) => suma + aCentavos(monto), 0);
  const { proveedorId, nombreEmisor, serie, numero, fechaEmision, moneda, periodo } = documento;
  const retenciones = { iva: retenido('iva'), isr: retenido('isr') };
  return {
    ...{ id: crypto.randomUUID(), proveedorId, nombreEmisor, serie, numero, fechaEmision, moneda, periodo },
    anulado: false,
    total,
    totalConNotas: total,
    saldo: total - retenciones.iva - retenciones.isr,
    retenciones,
  };
}
