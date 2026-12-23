import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { Ciclo } from '../../../dominio/ciclo.js';
import {
  CicloSinCosecha,
  CierreDeFormacion,
  PrecioDeReferenciaSinPermiso,
  PrecioParaRepartirFaltante,
} from '../../../dominio/errores-de-cierres.js';
import type { RentaPorResolver } from '../../../dominio/errores-de-ajuste-de-renta.js';
import { CicloNoAbierto } from '../../../dominio/errores-de-ciclos.js';
import type { AjusteDeRentaPropuesto } from '../../../dominio/ajuste-de-renta-al-cerrar.js';
import { liquidarCierre, type LiquidacionDelCierre } from '../../../dominio/liquidacion-del-cierre.js';
import type { AvisoDeCierre, SolicitudDeCierre } from '../../dto/cierre.dto.js';
import type { RenglonDeCosechaParaCerrar, TotalesDelCiclo } from '../../puertos/cierres.js';
import type { DependenciasDeCierres } from './dependencias-de-cierres.js';
import { FechaDelCierre, mayorFecha } from './fecha-del-cierre.js';
import { exigirMontosPermitidos } from './permisos-del-cierre.js';
import { avisosDePrecios, conLaUnidad, preciosParaRepartir } from './precios-del-cierre.js';
import { PreparadorDeRentaDelCierre } from './preparar-renta-del-cierre.js';

/** Todo lo que el cierre decide antes de escribir nada. */
export interface CierrePreparado {
  fecha: string;
  /** La fecha de la última cosecha o pérdida del ciclo; nula si no tiene. */
  ultima: string | null;
  totales: TotalesDelCiclo;
  renglones: RenglonDeCosechaParaCerrar[];
  liquidacion: LiquidacionDelCierre;
  /** Los devengos de ajuste de la renta en porcentaje que el cierre escribirá; los totales ya los incluyen. */
  ajustesDeRenta: AjusteDeRentaPropuesto[];
  /** La renta de un producto distinto del pactado que hay que resolver antes de cerrar. */
  rentasPorResolver: RentaPorResolver[];
  /** Los días desde el último devengo que lo hacen antiguo; la pantalla del cierre los usa para avisar. */
  diasParaDevengoAntiguo: number;
  avisos: AvisoDeCierre[];
}

/** Los totales del ciclo con el ajuste de la renta ya cargado: sube (o baja) el costo real y el saldo. */
function conLaRentaAjustada(totales: TotalesDelCiclo, ajustes: readonly AjusteDeRentaPropuesto[]): TotalesDelCiclo {
  const neto = ajustes.reduce((suma, ajuste) => suma + ajuste.montoCentavos, 0);
  return {
    ...totales,
    costoRealCentavos: totales.costoRealCentavos + neto,
    saldoCentavos: totales.saldoCentavos + neto,
  };
}

/** Revisa que el ciclo se pueda cerrar y calcula su liquidación, sin tocar nada. */
export class PreparadorDelCierre {
  private readonly renta: PreparadorDeRentaDelCierre;
  private readonly fechas: FechaDelCierre;

  constructor(private readonly dependencias: DependenciasDeCierres) {
    this.renta = new PreparadorDeRentaDelCierre(dependencias.renta);
    this.fechas = new FechaDelCierre(dependencias);
  }

  /**
   * @throws CierreDeFormacion si es un ciclo de formación sin pérdida total (termina al iniciar la producción).
   * @throws CicloNoAbierto si ya está cerrado o anulado.
   * @throws CicloSinCosecha si no tiene cosechas ni pérdidas.
   * @throws CicloInvalido si la fecha es futura.
   * @throws MontoDelCierreSinPermiso si quien cierra no ve costos y manda valores o precios.
   * @throws FechaDeCierreAnterior, MovimientoPosteriorAlCierre, FechaDeCierreCerrada según la fecha.
   * @throws RentaPasaDeLaCosechaAlCerrar, RentaPorAjustarAlCerrar y los del ajuste de la renta según la configuración.
   * @throws PrecioParaRepartirFaltante si hay varios artículos y a alguno le falta el precio.
   */
  async preparar(
    operador: Operador,
    entrada: { ciclo: Ciclo; solicitud: SolicitudDeCierre; verCostos: boolean; alCerrar?: boolean },
  ): Promise<CierrePreparado> {
    const { ciclo, solicitud, verCostos, alCerrar = false } = entrada;
    exigirMontosPermitidos(solicitud, verCostos);
    await this.exigirCerrable(ciclo);
    const { totales: delAuxiliar, renglones, ultima } = await this.leer(ciclo);
    const fecha = await this.fechas.elegir(operador, { ciclo, solicitud, ultima });
    const renta = await this.renta.preparar(operador, {
      ...{ ciclo, fecha, solicitud, verCostos, alCerrar, cosechas: renglones },
    });
    const totales = conLaRentaAjustada(delAuxiliar, renta.ajustes);
    const liquidacion = await this.liquidar({ ciclo, solicitud, totales, renglones, verCostos });
    const avisos = await this.avisos(operador, { ciclo, renglones, liquidacion, verCostos });
    const delPrecio = avisosDePrecios(liquidacion.preciosUsados, verCostos);
    return {
      ...{ fecha, ultima, totales },
      ...{ renglones, liquidacion },
      ajustesDeRenta: renta.ajustes,
      rentasPorResolver: renta.porResolver,
      diasParaDevengoAntiguo: renta.diasParaDevengoAntiguo,
      avisos: [...avisos, ...renta.avisos, ...delPrecio],
    };
  }

  private async liquidar(entrada: {
    ciclo: Ciclo;
    solicitud: SolicitudDeCierre;
    totales: TotalesDelCiclo;
    renglones: RenglonDeCosechaParaCerrar[];
    verCostos: boolean;
  }): Promise<LiquidacionDelCierre> {
    const { ciclo, solicitud, totales, renglones, verCostos } = entrada;
    const cultivoId = ciclo.instantanea().cultivoId;
    const precios = await preciosParaRepartir(this.dependencias.costos, { cultivoId, solicitud });
    try {
      return liquidarCierre({
        costoRealCentavos: totales.costoRealCentavos,
        perdidasCentavos: totales.perdidasCentavos,
        renglones,
        precios,
      });
    } catch (error) {
      if (!(error instanceof PrecioParaRepartirFaltante)) throw error;
      if (!verCostos) throw new PrecioDeReferenciaSinPermiso((error.detalles as { nombre: string }).nombre);
      throw await conLaUnidad(this.dependencias.costos, error);
    }
  }

  /**
   * Un ciclo de formación solo se cierra con pérdida total (lo demás termina al iniciar la producción).
   * @throws CierreDeFormacion, CicloNoAbierto
   */
  private async exigirCerrable(ciclo: Ciclo): Promise<void> {
    if (ciclo.clase === 'formacion' && !(await this.dependencias.costos.perdidas(ciclo.id.valor)).hayPerdidaTotal)
      throw new CierreDeFormacion();
    if (!ciclo.estaAbierto()) throw new CicloNoAbierto();
  }

  /** La fecha de la última cosecha o pérdida del ciclo; nula si no tiene. */
  async ultimaFecha(ciclo: Ciclo): Promise<string | null> {
    return (await this.leer(ciclo)).ultima;
  }

  /**
   * Lo que el ciclo lleva: totales, renglones de cosecha y la fecha de la última cosecha o pérdida. Las cosechas de una
   * formación se valoran a referencia y no cuentan para el cierre.
   */
  private async leer(ciclo: Ciclo) {
    const { costos } = this.dependencias;
    const cicloId = ciclo.id.valor;
    const totales = await costos.totales(cicloId);
    const renglones = ciclo.clase === 'formacion' ? [] : await costos.renglones(cicloId);
    const perdidas = await costos.perdidas(cicloId);
    if (renglones.length === 0 && perdidas.ultimaFecha === null) throw new CicloSinCosecha();
    return { totales, renglones, ultima: mayorFecha([perdidas.ultimaFecha, ...renglones.map((r) => r.fecha)]) };
  }

  private async avisos(
    operador: Operador,
    entrada: {
      ciclo: Ciclo;
      renglones: readonly RenglonDeCosechaParaCerrar[];
      liquidacion: LiquidacionDelCierre;
      verCostos: boolean;
    },
  ): Promise<AvisoDeCierre[]> {
    const { ciclo, renglones, liquidacion, verCostos } = entrada;
    const avisos = [...(await this.avisoDeSubproducto(operador, { ciclo, renglones }))];
    if (liquidacion.deterioroCentavos > 0) avisos.push(avisoDeDeterioro(liquidacion.deterioroCentavos, verCostos));
    if (liquidacion.costoConjuntoCentavos > 0 && unSoloArticuloSinPrecio(renglones)) avisos.push(AVISO_SIN_PRECIO);
    return avisos;
  }

  private async avisoDeSubproducto(
    operador: Operador,
    entrada: { ciclo: Ciclo; renglones: readonly RenglonDeCosechaParaCerrar[] },
  ): Promise<AvisoDeCierre[]> {
    const { configuracion, costos } = this.dependencias;
    if (entrada.renglones.some((renglon) => renglon.papel === 'subproducto')) return [];
    if (!(await configuracion.avisarSubproductoPendiente(operador))) return [];
    const nombres = await costos.subproductosDelCultivo(entrada.ciclo.instantanea().cultivoId);
    if (nombres.length === 0) return [];
    const cuales = nombres.map((nombre) => `«${nombre}»`).join(' o ');
    return [
      {
        codigo: 'subproducto_pendiente',
        mensaje: `¿Ya salió ${cuales}? Si lo va a vender, regístrelo antes de cerrar.`,
      },
    ];
  }
}

/** Con varios artículos el precio se exige para repartir; con uno solo, sin precio no hay con qué revisar el valor neto. */
function unSoloArticuloSinPrecio(renglones: readonly RenglonDeCosechaParaCerrar[]): boolean {
  const delConjunto = renglones.filter((renglon) => renglon.papel !== 'subproducto');
  const articulos = new Set(delConjunto.map((renglon) => renglon.articuloId));
  return articulos.size === 1 && delConjunto.some((renglon) => renglon.valorDeReferenciaCentavos === null);
}

/** Sin precio de referencia no se compara el costo con el valor neto realizable (NIIF para las Pymes 13.19). */
const AVISO_SIN_PRECIO: AvisoDeCierre = {
  codigo: 'sin_precio_para_valor_neto',
  mensaje: 'Sin precio para revisar el valor neto',
};

function avisoDeDeterioro(deterioroCentavos: number, verCostos: boolean): AvisoDeCierre {
  const monto = verCostos ? ` de Q ${deCentavos(deterioroCentavos)}` : '';
  return {
    codigo: 'deterioro_posible',
    mensaje: `Deterioro posible${monto}: el costo del ciclo pasa del valor neto de lo cosechado. Sale del ciclo como deterioro del ciclo.`,
  };
}
