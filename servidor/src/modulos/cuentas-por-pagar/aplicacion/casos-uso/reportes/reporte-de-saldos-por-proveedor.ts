import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { aCentavos, deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { MONEDA_DE_LIBROS } from '../../../dominio/conversion-de-moneda.js';
import { agruparPorNit, repartirEnBloques, type SaldoDeNit } from '../../../dominio/saldos-por-nit.js';
import { filaDeSaldoDto, totalesDeSaldosDto } from '../../dto/dto-de-saldos-al-corte.js';
import type {
  ConciliacionDeSaldosDto,
  FilaDeSaldoDto,
  ReporteDeSaldosPorProveedorDto,
  SeccionDeSaldosEnMonedaDto,
  TotalesDeSaldosDto,
} from '../../dto/saldos-al-corte.dto.js';
import type { ConsultasDeNotasSinAplicar } from '../../puertos/puertos-de-notas-sin-aplicar.js';
import type { BaseDelCorte } from '../../puertos/puertos-de-saldos-al-corte.js';
import { avisosDeNitRepetido, avisosDelCorte, LEYENDAS_DE_SALDOS } from './avisos-de-saldos.js';
import { baseDelCorte, type DependenciasDeReportesDeSaldos, type SolicitudDeCorte } from './base-del-corte.js';
import { avisoDeMonedasSinTipo, EquivalentesAlCorte } from './equivalentes-al-corte.js';

/** Lo que necesita R1: lo de todos los reportes de saldos y la lectura de R11 para la conciliación al pie. */
export interface DependenciasDeSaldosPorProveedor extends DependenciasDeReportesDeSaldos {
  notasSinAplicar: ConsultasDeNotasSinAplicar;
}

/** Los filtros de R1. */
export interface FiltroDeSaldosPorProveedor extends SolicitudDeCorte {
  /** Incluir los NIT cuyo neto al corte es cero. */
  incluirSinSaldo: boolean;
  orden: 'nombre' | 'mayor_saldo';
}

const porMayorSaldo = (a: SaldoDeNit, b: SaldoDeNit) => Math.abs(b.neto) - Math.abs(a.neto);

/** Por nombre (como los entrega la agrupación) o con el mayor saldo primero. */
const ordenados = (grupos: SaldoDeNit[], orden: FiltroDeSaldosPorProveedor['orden']): SaldoDeNit[] =>
  orden === 'mayor_saldo' ? [...grupos].sort(porMayorSaldo) : grupos;

/** La conciliación solo tiene sentido con todos los proveedores y toda autorización: la transitoria es de la empresa. */
const conciliable = ({ proveedorId, autorizacion }: FiltroDeSaldosPorProveedor): boolean =>
  proveedorId === undefined && autorizacion === 'todos';

function conciliacionDe(saldoNeto: string, pagosPorAplicarCentavos: number): ConciliacionDeSaldosDto {
  return {
    saldoNetoDelAuxiliar: saldoNeto,
    pagosPorAplicar: deCentavos(pagosPorAplicarCentavos),
    proveedoresNetoDePagosPorAplicar: deCentavos(aCentavos(saldoNeto) - pagosPorAplicarCentavos),
  };
}

/** El cuerpo de R1 de una sola moneda, antes de pasarlo a la API. */
interface CuerpoDeMoneda {
  grupos: SaldoDeNit[];
  acreedores: FilaDeSaldoDto[];
  deudores: FilaDeSaldoDto[];
  totales: TotalesDeSaldosDto;
  saldosAFavorCentavos: number;
}

/** El saldo neto en quetzales de todo: el de GTQ y los equivalentes; nulo si a alguna moneda le falta el tipo. */
function saldoGeneral(quetzales: TotalesDeSaldosDto, extranjeras: SeccionDeSaldosEnMonedaDto[]): string | null {
  const equivalentes = extranjeras.map(({ equivalenteEnQuetzales }) => equivalenteEnQuetzales.saldoNeto);
  if (equivalentes.some((monto) => monto === null)) return null;
  const suma = equivalentes.reduce((total, monto) => total + aCentavos(monto ?? '0'), aCentavos(quetzales.saldoNeto));
  return deCentavos(suma);
}

/** Lo que cada sección en moneda extranjera necesita además de su moneda. */
interface ContextoDeSecciones {
  filtro: FiltroDeSaldosPorProveedor;
  equivalentes: EquivalentesAlCorte;
}

/**
 * R1: el saldo de cada NIT al corte, en dos bloques (se le debe pagar y nos debe), con cargos por tramo de antigüedad,
 * saldos a favor, comprometido y sin autorizar. Nunca se netea un NIT con otro (`docs/modulos/diseno-cp5-reportes.md`) ni
 * se suma una moneda con otra: las cifras de siempre son las de quetzales y cada moneda extranjera con documentos tiene su
 * sección, con su equivalente en quetzales al tipo de la fecha de corte (`docs/modulos/diseno-multimoneda.md` §7.4.7).
 */
export class ReporteDeSaldosPorProveedor {
  constructor(private readonly dependencias: DependenciasDeSaldosPorProveedor) {}

  ejecutar(operador: Operador, filtro: FiltroDeSaldosPorProveedor): Promise<ReporteDeSaldosPorProveedorDto> {
    const { unidadDeTrabajo, consultas, tipos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const base = await baseDelCorte(this.dependencias, operador, filtro);
      const equivalentes = new EquivalentesAlCorte(tipos, base.corte);
      const quetzales = await this.cuerpoDe(base, MONEDA_DE_LIBROS, filtro);
      const extranjeras = await this.seccionesExtranjeras(base, { filtro, equivalentes });
      const avisos = avisosDelCorte(await consultas.avisosDelCorte(base), base);
      return {
        corte: base.corte,
        fechaDeInicio: base.fechaDeInicio,
        acreedores: quetzales.acreedores,
        deudores: quetzales.deudores,
        totales: quetzales.totales,
        extranjeras,
        saldoNetoGeneralEnQuetzales: saldoGeneral(quetzales.totales, extranjeras),
        conciliacion: conciliable(filtro)
          ? conciliacionDe(quetzales.totales.saldoNeto, await this.porAplicar(base))
          : undefined,
        avisos: [...avisos, ...avisoDeMonedasSinTipo(equivalentes), ...avisosDeNitRepetido(quetzales.grupos)],
        leyendas: LEYENDAS_DE_SALDOS,
      };
    });
  }

  /** Los saldos de una moneda agrupados por NIT, repartidos en los dos bloques y ya como los entrega la API. */
  private async cuerpoDe(
    base: BaseDelCorte,
    moneda: string,
    filtro: FiltroDeSaldosPorProveedor,
  ): Promise<CuerpoDeMoneda> {
    const grupos = agruparPorNit(await this.dependencias.consultas.saldosPorProveedor({ ...base, moneda }));
    const { acreedores, deudores } = repartirEnBloques(grupos, filtro.incluirSinSaldo);
    return {
      grupos,
      acreedores: ordenados(acreedores, filtro.orden).map((grupo) => filaDeSaldoDto(grupo, false)),
      deudores: ordenados(deudores, filtro.orden).map((grupo) => filaDeSaldoDto(grupo, true)),
      totales: totalesDeSaldosDto(acreedores, deudores),
      saldosAFavorCentavos: [...acreedores, ...deudores].reduce((suma, grupo) => suma + grupo.saldosAFavor, 0),
    };
  }

  private async seccionesExtranjeras(base: BaseDelCorte, contexto: ContextoDeSecciones) {
    const secciones: SeccionDeSaldosEnMonedaDto[] = [];
    for (const moneda of await this.dependencias.consultas.monedasExtranjerasDelCorte(base)) {
      secciones.push(await this.seccionExtranjera(base, moneda, contexto));
    }
    return secciones;
  }

  private async seccionExtranjera(
    base: BaseDelCorte,
    moneda: string,
    { filtro, equivalentes }: ContextoDeSecciones,
  ): Promise<SeccionDeSaldosEnMonedaDto> {
    const { grupos: _grupos, saldosAFavorCentavos, ...cuerpo } = await this.cuerpoDe(base, moneda, filtro);
    const aQuetzales = (centavos: number) => equivalentes.enQuetzales(moneda, centavos);
    return {
      moneda,
      ...cuerpo,
      acreedores: await equivalentes.conEquivalentesDeSaldo(moneda, cuerpo.acreedores),
      deudores: await equivalentes.conEquivalentesDeSaldo(moneda, cuerpo.deudores),
      conversion: await equivalentes.conversion(moneda),
      equivalenteEnQuetzales: {
        totalCargos: await aQuetzales(aCentavos(cuerpo.totales.totalCargos)),
        saldosAFavor: await aQuetzales(saldosAFavorCentavos),
        saldoNeto: await aQuetzales(aCentavos(cuerpo.totales.saldoNeto)),
      },
    };
  }

  /** El saldo de la transitoria al corte, en quetzales: lo que sumó R11 de GTQ. */
  private async porAplicar({ empresaId, corte }: { empresaId: string; corte: string }): Promise<number> {
    const notas = await this.dependencias.notasSinAplicar.notasSinAplicar({
      empresaId,
      corte,
      moneda: MONEDA_DE_LIBROS,
    });
    return notas.reduce((total, nota) => total + nota.montoCentavos - nota.aplicadoCentavos, 0);
  }
}
