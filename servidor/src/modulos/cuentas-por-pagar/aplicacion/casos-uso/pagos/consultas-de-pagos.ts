import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { MediosDePago } from '../../../../core/contratos/bancos.contratos.js';
import type { ProveedorPorPagarDto } from '../../dto/cargos-para-pagar.dto.js';
import type { NotaParaLigarDto } from '../../dto/notas-para-ligar.dto.js';
import type { FiltroDeNotasParaLigar, NotasParaLigar } from '../../puertos/puertos-de-notas-para-ligar.js';
import type {
  ChequeDeAperturaParaElegir,
  ConsultasDeChequesDeApertura,
  FiltroDeChequesDeApertura,
} from '../../puertos/puertos-de-consultas.js';
import type { ConsultasDePagos, PagosEnBancos } from '../../puertos/puertos-de-pagos.js';

export interface FiltroDeProveedoresPorPagar {
  buscar?: string;
  pagina: number;
  limite: number;
}

/** Los proveedores con cargos autorizados con saldo en contraseñas vigentes: el selector de la ventana de pago. */
export class ListarProveedoresPorPagar {
  constructor(
    private readonly dependencias: {
      unidadDeTrabajo: UnidadDeTrabajo;
      consultasDePagos: ConsultasDePagos;
      reloj: Reloj;
    },
  ) {}

  ejecutar(
    operador: Operador,
    filtro: FiltroDeProveedoresPorPagar,
  ): Promise<{ elementos: ProveedorPorPagarDto[]; total: number }> {
    const { unidadDeTrabajo, consultasDePagos, reloj } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const { filas, total } = await consultasDePagos.proveedoresPorPagar(filtro, await reloj.hoy(operador));
      const elementos = filas.map(({ porPagarCentavos, disponibleCentavos, ...proveedor }) => ({
        ...proveedor,
        porPagar: deCentavos(porPagarCentavos),
        disponible: deCentavos(disponibleCentavos),
      }));
      return { elementos, total };
    });
  }
}

/** Las cuentas (y las tarjetas de crédito, si se piden) y chequeras activas de Bancos con su siguiente cheque y su saldo a la fecha, para elegir con qué pagar. */
export class ObtenerMediosDePago {
  constructor(
    private readonly dependencias: { unidadDeTrabajo: UnidadDeTrabajo; bancos: PagosEnBancos; reloj: Reloj },
  ) {}

  ejecutar(
    operador: Operador,
    { fecha, conTarjetas }: { fecha?: string; conTarjetas?: boolean } = {},
  ): Promise<MediosDePago> {
    const { unidadDeTrabajo, bancos, reloj } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () =>
      bancos.medios(operador, fecha ?? (await reloj.hoy(operador)), { conTarjetas: conTarjetas ?? false }),
    );
  }
}

/** Las notas de débito marcadas para Cuentas por pagar con lo que les queda por aplicar: la lista de la ventana de ligar. */
export class ListarNotasParaLigar {
  constructor(private readonly dependencias: { unidadDeTrabajo: UnidadDeTrabajo; notas: NotasParaLigar }) {}

  ejecutar(operador: Operador, filtro: FiltroDeNotasParaLigar): Promise<{ elementos: NotaParaLigarDto[] }> {
    const { unidadDeTrabajo, notas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const filas = await notas.listar(filtro);
      const elementos = filas.map(({ montoCentavos, aplicadoCentavos, ligable: _ligable, ...nota }) => ({
        ...nota,
        monto: deCentavos(montoCentavos),
        aplicado: deCentavos(aplicadoCentavos),
        disponible: deCentavos(montoCentavos - aplicadoCentavos),
      }));
      return { elementos };
    });
  }
}

/** Un cheque de la carga inicial para elegirlo en la ventana de pago. Dinero como texto con dos decimales. */
export interface ChequeDeAperturaDto extends Omit<ChequeDeAperturaParaElegir, 'montoCentavos'> {
  monto: string;
}

/**
 * Los cheques de la carga inicial de la empresa: los posfechados sin ligar (para pagar con «Cheque de apertura») o los
 * que están en circulación (para el campo informativo de la cuenta de apertura). Los del mismo nombre del proveedor, primero.
 */
export class ListarChequesDeApertura {
  constructor(
    private readonly dependencias: {
      unidadDeTrabajo: UnidadDeTrabajo;
      chequesDeApertura: ConsultasDeChequesDeApertura;
    },
  ) {}

  ejecutar(operador: Operador, filtro: FiltroDeChequesDeApertura): Promise<{ elementos: ChequeDeAperturaDto[] }> {
    const { unidadDeTrabajo, chequesDeApertura } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const filas = await chequesDeApertura.listar(filtro);
      return { elementos: filas.map(({ montoCentavos, ...fila }) => ({ ...fila, monto: deCentavos(montoCentavos) })) };
    });
  }
}
