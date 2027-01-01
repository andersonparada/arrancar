import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { situacionDePago, type SituacionDePago } from '../../../dominio/calculo-de-pago.js';
import type { PagoDeDocumento } from '../../../dominio/pago-de-documento.js';
import type { RepositorioDePagos } from '../../puertos/puertos-de-pagos.js';

export interface PagosDeUnDocumentoDto {
  situacion: SituacionDePago;
  saldo: string;
  pagos: (Omit<PagoDeDocumento, 'monto' | 'retencionNoPracticada'> & {
    monto: string;
    retencionNoPracticada: string;
  })[];
}

/** El estado de pago de un documento y sus pagos y devoluciones vigentes. */
export class ConsultarPagos {
  constructor(private readonly dependencias: { unidadDeTrabajo: UnidadDeTrabajo; pagos: RepositorioDePagos }) {}

  ejecutar(operador: Operador, documentoId: string): Promise<PagosDeUnDocumentoDto> {
    const { unidadDeTrabajo, pagos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const documento = await pagos.bloquearDocumento(documentoId);
      if (!documento) throw new RecursoNoEncontrado('El documento');
      const vigentes = await pagos.vigentes(documentoId);
      const porAclarar = vigentes.some((pago) => pago.forma === 'por_aclarar');
      return {
        situacion: situacionDePago({ saldo: documento.saldo, porAclarar }),
        saldo: deCentavos(documento.saldo),
        pagos: vigentes.map(({ vigente: _vigente, creadoEn: _creadoEn, monto, retencionNoPracticada, ...pago }) => ({
          ...pago,
          monto: deCentavos(monto),
          retencionNoPracticada: deCentavos(retencionNoPracticada),
        })),
      };
    });
  }
}
