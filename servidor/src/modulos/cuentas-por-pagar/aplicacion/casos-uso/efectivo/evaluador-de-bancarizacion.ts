import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type {
  CargoPorBancarizar,
  EvaluacionDeBancarizacion,
} from '../../../../core/contratos/libro-de-compras.contratos.js';
import { etiquetaDe } from '../../../dominio/documento-por-pagar.js';
import { retencionPorDescontar } from '../../../dominio/registro-de-pago.js';
import {
  EfectivoSobreElUmbral,
  MotivoSinBancarizarObligatorio,
} from '../../../dominio/errores-de-pagos-en-efectivo.js';
import type { LineaRevisada } from '../pagos/dependencias-de-pagos.js';
import type { DependenciasDeEfectivo } from './dependencias-de-efectivo.js';
import type { PagoRevisado } from './peticion-de-efectivo.js';

type Dependencias = Pick<DependenciasDeEfectivo, 'fiscal' | 'bancarizacionDelLibro' | 'pagos'>;

/** Lo que resuelve la bancarización de un pago en efectivo: los avisos, y el motivo si se usó la excepción. */
export interface BancarizacionDelPago {
  avisos: string[];
  /** El motivo de la excepción; `null` si no se usó (el pago está bancarizado, no llega al umbral o no tiene efecto). */
  motivoSinBancarizar: string | null;
}

/** El pago a evaluar, con quién lo evalúa y de cuándo es. */
export interface PagoPorBancarizar {
  pago: PagoRevisado;
  fecha: string;
  fechaDeInicio: string | null;
  /** El usuario tiene `pagos.efectivo-sin-bancarizar`. */
  puedeSinBancarizar: boolean;
}

export interface ConsultaDeBancarizacion {
  proveedorId: string;
  fecha: string;
  fechaDeInicio: string | null;
  /** Antes de retenciones: lo entregado más lo retenido que este pago descuenta. */
  montoCentavos: number;
  lineas: readonly Pick<LineaRevisada, 'fila'>[];
}

/**
 * La bancarización de un pago en efectivo (§5.3): le pide al libro que la evalúe (`libro-de-compras.evaluar_bancarizacion`:
 * suma lo pagado al proveedor en el mes por todos los módulos, mira qué perdería la empresa según su régimen y el documento y
 * dice si el pago llega al umbral). Si el libro dice `bloquear`, el pago se rechaza salvo que traiga el motivo de quien tiene
 * el permiso. Sin datos fiscales solo avisa.
 */
export class EvaluadorDeBancarizacion {
  constructor(private readonly dependencias: Dependencias) {}

  /**
   * @throws EfectivoSobreElUmbral, MotivoSinBancarizarObligatorio
   */
  async evaluar(operador: Operador, por: PagoPorBancarizar): Promise<BancarizacionDelPago> {
    const { pago, fecha, fechaDeInicio } = por;
    const { proveedorId } = pago.peticion;
    const montoCentavos = await this.antesDeRetenciones(pago.lineas);
    const consulta = { proveedorId, fecha, fechaDeInicio, montoCentavos, lineas: pago.lineas };
    const evaluacion = await this.consultar(operador, consulta);
    if (evaluacion.resultado === 'libre') return { avisos: [], motivoSinBancarizar: null };
    const mensaje = evaluacion.mensaje ?? '';
    if (evaluacion.resultado === 'avisar') return { avisos: [mensaje], motivoSinBancarizar: null };
    return { avisos: [mensaje], motivoSinBancarizar: this.motivo(por, mensaje) };
  }

  /** Lo que dice el libro de pagar en efectivo esos cargos: `montoCentavos` es lo que aún no está en lo pagado. */
  async consultar(operador: Operador, consulta: ConsultaDeBancarizacion): Promise<EvaluacionDeBancarizacion> {
    const { proveedorId, fecha, montoCentavos, lineas, fechaDeInicio } = consulta;
    return this.dependencias.bancarizacionDelLibro.evaluar(operador, {
      proveedorId,
      proveedorNombre: lineas[0]!.fila.libro.proveedorNombre,
      fecha,
      montoEnEfectivoCentavos: montoCentavos,
      cargos: await this.cargos(lineas, fechaDeInicio),
    });
  }

  /** El umbral se mide antes de retenciones: lo retenido es parte del precio, pagada por cuenta del proveedor. */
  private async antesDeRetenciones(lineas: readonly LineaRevisada[]): Promise<number> {
    const ids = lineas.map(({ fila }) => fila.documento.id);
    const ya = await this.dependencias.pagos.conRetencionYaDescontada(ids);
    return lineas.reduce(
      (suma, { montoCentavos, fila: { documento } }) =>
        suma + montoCentavos + retencionPorDescontar(documento, ya.has(documento.id)),
      0,
    );
  }

  /** El motivo de la excepción: solo lo acepta de quien tiene el permiso, que además debe escribirlo. */
  private motivo({ pago, puedeSinBancarizar }: PagoPorBancarizar, mensaje: string): string {
    if (!puedeSinBancarizar) throw new EfectivoSobreElUmbral(mensaje, pago.indice);
    const motivo = pago.peticion.motivoSinBancarizar?.trim();
    if (!motivo) throw new MotivoSinBancarizarObligatorio(pago.indice);
    return motivo;
  }

  /** Los cargos para el libro: el id de su documento y, en un saldo inicial, lo que pierde según la fecha de inicio. */
  private async cargos(
    lineas: ConsultaDeBancarizacion['lineas'],
    fechaDeInicio: string | null,
  ): Promise<CargoPorBancarizar[]> {
    const delSaldoInicial = lineas.some(({ fila }) => fila.documento.documentoId === null)
      ? await this.efectoDelSaldoInicial(fechaDeInicio)
      : null;
    return lineas.map(({ fila: { documento } }) => ({
      documentoDeCompraId: documento.documentoId,
      etiqueta: etiquetaDe(documento),
      totalCentavos: documento.totalCentavos,
      ...(documento.documentoId === null ? { efectoDeSaldoInicial: delSaldoInicial } : {}),
    }));
  }

  /** Un saldo inicial pierde lo que dice el régimen de la empresa en su fecha de inicio; sin ella no se sabe. */
  private efectoDelSaldoInicial(fechaDeInicio: string | null) {
    return fechaDeInicio === null ? Promise.resolve(null) : this.dependencias.fiscal.efectoDeLaEmpresa(fechaDeInicio);
  }
}
