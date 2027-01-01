import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { situacionDePago, type SituacionDePago } from '../../../dominio/calculo-de-pago.js';
import type { PagoDeDocumento } from '../../../dominio/pago-de-documento.js';
import type { EfectivoDelPago } from './efectivo-del-pago.js';
import type {
  MovimientoDisponibleDto,
  MovimientosDisponibles,
  RepositorioDePagos,
} from '../../puertos/puertos-de-pagos.js';

export interface PagosDeUnDocumentoDto {
  situacion: SituacionDePago;
  saldo: string;
  pagos: (Omit<PagoDeDocumento, 'monto' | 'retencionNoPracticada'> & {
    monto: string;
    retencionNoPracticada: string;
    /** El cheque, transferencia o crédito enlazado; solo para quien puede ver los movimientos. */
    movimiento?: MovimientoDisponibleDto;
    /** Pago en efectivo anterior al primer conteo del dinero guardado: no bajó de él. */
    antesDelPrimerConteo?: boolean;
  })[];
}

export interface ConsultaDePagos {
  documentoId: string;
  /** Si el usuario tiene `bancos.movimientos.ver`. */
  verMovimientos: boolean;
}

/** El estado de pago de un documento y sus pagos y devoluciones vigentes. */
export class ConsultarPagos {
  constructor(
    private readonly dependencias: {
      unidadDeTrabajo: UnidadDeTrabajo;
      pagos: RepositorioDePagos;
      disponibles: MovimientosDisponibles;
      efectivo: Pick<EfectivoDelPago, 'paraPreguntar'>;
    },
  ) {}

  ejecutar(operador: Operador, { documentoId, verMovimientos }: ConsultaDePagos): Promise<PagosDeUnDocumentoDto> {
    const { unidadDeTrabajo, pagos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const documento = await pagos.bloquearDocumento(documentoId);
      if (!documento) throw new RecursoNoEncontrado('El documento');
      const vigentes = await pagos.vigentes(documentoId);
      const porAclarar = vigentes.some((pago) => pago.forma === 'por_aclarar');
      const movimientos = verMovimientos ? await this.movimientosDe(vigentes) : new Map();
      const anteriores = await this.anterioresAlConteo(operador, vigentes);
      return {
        situacion: situacionDePago({ saldo: documento.saldo, porAclarar }),
        saldo: deCentavos(documento.saldo),
        pagos: vigentes.map(({ vigente: _vigente, creadoEn: _creadoEn, monto, retencionNoPracticada, ...pago }) => ({
          ...pago,
          monto: deCentavos(monto),
          retencionNoPracticada: deCentavos(retencionNoPracticada),
          movimiento: movimientos.get(pago.movimientoBancarioId),
          ...(anteriores.has(pago.id) ? { antesDelPrimerConteo: true } : {}),
        })),
      };
    });
  }

  private async anterioresAlConteo(operador: Operador, pagos: readonly PagoDeDocumento[]): Promise<Set<string>> {
    const enEfectivo = pagos.filter(
      ({ forma, sentido, conMovimientoGuardado }) =>
        forma === 'efectivo' && sentido === 'pago' && !conMovimientoGuardado,
    );
    const anteriores = new Set<string>();
    for (const { id, fecha } of enEfectivo) {
      if ((await this.dependencias.efectivo.paraPreguntar(operador, fecha)).antesDelPrimerConteo) anteriores.add(id);
    }
    return anteriores;
  }

  private async movimientosDe(pagos: readonly Pick<PagoDeDocumento, 'movimientoBancarioId'>[]) {
    const ids = pagos.flatMap((pago) => (pago.movimientoBancarioId ? [pago.movimientoBancarioId] : []));
    const movimientos = await this.dependencias.disponibles.porIds(ids);
    return new Map<string | null, MovimientoDisponibleDto>(movimientos.map((m) => [m.id, m]));
  }
}
