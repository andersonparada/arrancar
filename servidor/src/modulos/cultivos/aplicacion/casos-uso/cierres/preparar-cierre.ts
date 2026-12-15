import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { Ciclo } from '../../../dominio/ciclo.js';
import {
  CicloSinCosecha,
  CierreDeFormacion,
  FechaDeCierreAnterior,
  FechaDeCierreCerrada,
  MovimientoPosteriorAlCierre,
  RentaPasaDeLaCosechaAlCerrar,
} from '../../../dominio/errores-de-cierres.js';
import { CicloInvalido, CicloNoAbierto } from '../../../dominio/errores-de-ciclos.js';
import { liquidarCierre, type LiquidacionDelCierre } from '../../../dominio/liquidacion-del-cierre.js';
import type { AvisoDeCierre, SolicitudDeCierre } from '../../dto/cierre.dto.js';
import type { RenglonDeCosechaParaCerrar, TotalesDelCiclo } from '../../puertos/cierres.js';
import type { DependenciasDeCierres } from './dependencias-de-cierres.js';

/** Todo lo que el cierre decide antes de escribir nada. */
export interface CierrePreparado {
  fecha: string;
  totales: TotalesDelCiclo;
  renglones: RenglonDeCosechaParaCerrar[];
  liquidacion: LiquidacionDelCierre;
  avisos: AvisoDeCierre[];
}

const mayor = (fechas: ReadonlyArray<string | null>): string | null =>
  fechas.reduce<string | null>((m, fecha) => (fecha !== null && (m === null || fecha > m) ? fecha : m), null);

/** Revisa que el ciclo se pueda cerrar y calcula su liquidación, sin tocar nada. */
export class PreparadorDelCierre {
  constructor(private readonly dependencias: DependenciasDeCierres) {}

  /**
   * @throws CierreDeFormacion si es un ciclo de formación (termina al iniciar la producción).
   * @throws CicloNoAbierto si ya está cerrado o anulado.
   * @throws CicloSinCosecha si no tiene cosechas ni pérdida total.
   * @throws CicloInvalido si la fecha es futura.
   * @throws FechaDeCierreAnterior, MovimientoPosteriorAlCierre, FechaDeCierreCerrada según la fecha.
   * @throws RentaPasaDeLaCosechaAlCerrar si la renta en porcentaje pasa de lo cosechado.
   */
  async preparar(
    operador: Operador,
    entrada: { ciclo: Ciclo; solicitud: SolicitudDeCierre; verCostos: boolean },
  ): Promise<CierrePreparado> {
    const { ciclo, solicitud, verCostos } = entrada;
    if (ciclo.clase === 'formacion') throw new CierreDeFormacion();
    if (!ciclo.estaAbierto()) throw new CicloNoAbierto();
    const { totales, renglones, ultima } = await this.leer(ciclo);
    const fecha = await this.fechaDelCierre(operador, { ciclo, solicitud, ultima });
    const liquidacion = liquidarCierre({
      costoRealCentavos: totales.costoRealCentavos,
      perdidasCentavos: totales.perdidasCentavos,
      renglones,
    });
    const avisos = await this.avisos(operador, { ciclo, renglones, liquidacion, verCostos });
    return { fecha, totales, renglones, liquidacion, avisos };
  }

  /** Lo que el ciclo lleva: totales, renglones de cosecha y la fecha de la última cosecha o pérdida. */
  private async leer(ciclo: Ciclo) {
    const { costos } = this.dependencias;
    const cicloId = ciclo.id.valor;
    const totales = await costos.totales(cicloId);
    const renglones = await costos.renglones(cicloId);
    const perdidas = await costos.perdidas(cicloId);
    const perdidaTotal =
      perdidas.hayPerdidaTotal ||
      (totales.costoRealCentavos > 0 && totales.perdidasCentavos >= totales.costoRealCentavos);
    if (renglones.length === 0 && !perdidaTotal) throw new CicloSinCosecha();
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
    const cuentas = await this.dependencias.renta.revisar(operador, ciclo);
    const exceso = cuentas.excesos[0];
    if (exceso) throw new RentaPasaDeLaCosechaAlCerrar(exceso);
    for (const faltante of cuentas.faltantes)
      avisos.push({
        codigo: 'renta_por_debajo_de_la_cosecha',
        mensaje: `La renta en especie devengada (${faltante.devengado}) es menor que el ${faltante.porcentaje} % de la cosecha (${faltante.tope}): revise si falta devengar.`,
      });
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
    mensaje: `Deterioro posible${monto}: el costo del ciclo pasa del valor neto de lo cosechado. Cultivos no lo ajusta; es una partida de Contabilidad.`,
  };
}
