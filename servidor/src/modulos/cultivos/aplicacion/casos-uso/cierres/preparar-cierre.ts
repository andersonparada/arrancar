import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { Ciclo } from '../../../dominio/ciclo.js';
import {
  CicloSinCosecha,
  CierreDeFormacion,
  FechaDeCierreAnterior,
  FechaDeCierreCerrada,
  MovimientoPosteriorAlCierre,
} from '../../../dominio/errores-de-cierres.js';
import { CicloInvalido, CicloNoAbierto } from '../../../dominio/errores-de-ciclos.js';
import type { AjusteDeRentaPropuesto } from '../../../dominio/ajuste-de-renta-al-cerrar.js';
import { liquidarCierre, type LiquidacionDelCierre } from '../../../dominio/liquidacion-del-cierre.js';
import type { AvisoDeCierre, SolicitudDeCierre } from '../../dto/cierre.dto.js';
import type { RenglonDeCosechaParaCerrar, TotalesDelCiclo } from '../../puertos/cierres.js';
import type { DependenciasDeCierres } from './dependencias-de-cierres.js';
import { avisosDePrecios, preciosParaRepartir } from './precios-del-cierre.js';
import { PreparadorDeRentaDelCierre } from './preparar-renta-del-cierre.js';

/** Todo lo que el cierre decide antes de escribir nada. */
export interface CierrePreparado {
  fecha: string;
  totales: TotalesDelCiclo;
  renglones: RenglonDeCosechaParaCerrar[];
  liquidacion: LiquidacionDelCierre;
  /** Los devengos de ajuste de la renta en porcentaje que el cierre escribirá; los totales ya los incluyen. */
  ajustesDeRenta: AjusteDeRentaPropuesto[];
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

const mayor = (fechas: ReadonlyArray<string | null>): string | null =>
  fechas.reduce<string | null>((m, fecha) => (fecha !== null && (m === null || fecha > m) ? fecha : m), null);

/** Revisa que el ciclo se pueda cerrar y calcula su liquidación, sin tocar nada. */
export class PreparadorDelCierre {
  private readonly renta: PreparadorDeRentaDelCierre;

  constructor(private readonly dependencias: DependenciasDeCierres) {
    this.renta = new PreparadorDeRentaDelCierre(dependencias.renta);
  }

  /**
   * @throws CierreDeFormacion si es un ciclo de formación (termina al iniciar la producción).
   * @throws CicloNoAbierto si ya está cerrado o anulado.
   * @throws CicloSinCosecha si no tiene cosechas ni pérdidas.
   * @throws CicloInvalido si la fecha es futura.
   * @throws FechaDeCierreAnterior, MovimientoPosteriorAlCierre, FechaDeCierreCerrada según la fecha.
   * @throws RentaPasaDeLaCosechaAlCerrar, RentaPorAjustarAlCerrar y los del ajuste de la renta según la configuración.
   * @throws PrecioParaRepartirFaltante si hay varios artículos y a alguno le falta el precio.
   */
  async preparar(
    operador: Operador,
    entrada: { ciclo: Ciclo; solicitud: SolicitudDeCierre; verCostos: boolean },
  ): Promise<CierrePreparado> {
    const { ciclo, solicitud, verCostos } = entrada;
    if (ciclo.clase === 'formacion') throw new CierreDeFormacion();
    if (!ciclo.estaAbierto()) throw new CicloNoAbierto();
    const { totales: delAuxiliar, renglones, ultima } = await this.leer(ciclo);
    const fecha = await this.fechaDelCierre(operador, { ciclo, solicitud, ultima });
    const renta = await this.renta.preparar(operador, { ciclo, fecha, solicitud });
    const totales = conLaRentaAjustada(delAuxiliar, renta.ajustes);
    const liquidacion = await this.liquidar({ ciclo, solicitud, totales, renglones });
    const avisos = await this.avisos(operador, { ciclo, renglones, liquidacion, verCostos });
    const delPrecio = avisosDePrecios(liquidacion.preciosUsados);
    return {
      fecha,
      totales,
      renglones,
      liquidacion,
      ajustesDeRenta: renta.ajustes,
      avisos: [...avisos, ...renta.avisos, ...delPrecio],
    };
  }

  private async liquidar(entrada: {
    ciclo: Ciclo;
    solicitud: SolicitudDeCierre;
    totales: TotalesDelCiclo;
    renglones: RenglonDeCosechaParaCerrar[];
  }): Promise<LiquidacionDelCierre> {
    const { ciclo, solicitud, totales, renglones } = entrada;
    const cultivoId = ciclo.instantanea().cultivoId;
    const precios = await preciosParaRepartir(this.dependencias.costos, { cultivoId, solicitud });
    return liquidarCierre({
      costoRealCentavos: totales.costoRealCentavos,
      perdidasCentavos: totales.perdidasCentavos,
      renglones,
      precios,
    });
  }

  /** Lo que el ciclo lleva: totales, renglones de cosecha y la fecha de la última cosecha o pérdida. */
  private async leer(ciclo: Ciclo) {
    const { costos } = this.dependencias;
    const cicloId = ciclo.id.valor;
    const totales = await costos.totales(cicloId);
    const renglones = await costos.renglones(cicloId);
    const perdidas = await costos.perdidas(cicloId);
    if (renglones.length === 0 && perdidas.ultimaFecha === null) throw new CicloSinCosecha();
    return { totales, renglones, ultima: mayor([perdidas.ultimaFecha, ...renglones.map((r) => r.fecha)]) };
  }

  private async fechaDelCierre(
    operador: Operador,
    entrada: { ciclo: Ciclo; solicitud: SolicitudDeCierre; ultima: string | null },
  ): Promise<string> {
    const { ciclo, solicitud, ultima } = entrada;
    const hoy = await this.dependencias.reloj.hoy(operador);
    const fecha = solicitud.fecha ?? (solicitud.enLaFechaDeLaUltimaCosecha && ultima ? ultima : hoy);
    if (fecha > hoy) throw new CicloInvalido('La fecha del cierre no puede ser futura.');
    if (ultima !== null && fecha < ultima) throw new FechaDeCierreAnterior(ultima);
    await this.exigirFechaLibre(operador, { cicloId: ciclo.id.valor, fecha });
    return fecha;
  }

  private async exigirFechaLibre(operador: Operador, entrada: { cicloId: string; fecha: string }): Promise<void> {
    const movimiento = await this.dependencias.costos.ultimoMovimiento(entrada.cicloId);
    if (movimiento !== null && entrada.fecha < movimiento) throw new MovimientoPosteriorAlCierre(movimiento);
    const abierto = await this.dependencias.fechas.primerDiaAbierto(operador, entrada.fecha);
    if (abierto !== null) throw new FechaDeCierreCerrada(abierto);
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
    return avisos;
  }

  private async avisoDeSubproducto(
    operador: Operador,
    entrada: { ciclo: Ciclo; renglones: readonly RenglonDeCosechaParaCerrar[] },
  ): Promise<AvisoDeCierre[]> {
    const { configuracion, costos } = this.dependencias;
    if (entrada.renglones.some((renglon) => renglon.papel === 'subproducto')) return [];
    if (!(await configuracion.avisarSubproductoPendiente(operador))) return [];
    if (!(await costos.cultivoConSubproductos(entrada.ciclo.instantanea().cultivoId))) return [];
    return [
      {
        codigo: 'subproducto_pendiente',
        mensaje: '¿Ya salió el rastrojo? Si lo va a vender, regístrelo antes de cerrar.',
      },
    ];
  }
}

function avisoDeDeterioro(deterioroCentavos: number, verCostos: boolean): AvisoDeCierre {
  const monto = verCostos ? ` de Q ${deCentavos(deterioroCentavos)}` : '';
  return {
    codigo: 'deterioro_posible',
    mensaje: `Deterioro posible${monto}: el costo del ciclo pasa del valor neto de lo cosechado. Sale del ciclo como deterioro del ciclo, una partida de Contabilidad.`,
  };
}
