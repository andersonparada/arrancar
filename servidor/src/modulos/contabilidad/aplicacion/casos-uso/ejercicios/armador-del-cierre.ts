import type { PendienteDelEjercicio } from '../../../../core/contratos/contabilidad.contratos.js';
import { PendienteDeUnModuloEnElEjercicio } from '../../../dominio/cierre/errores-de-ejercicio.js';
import { createHash } from 'node:crypto';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { ErrorEsperado } from '../../../../core/compartido/dominio/errores.js';
import { calcularCierre, type CalculoDelCierre } from '../../../dominio/cierre/calculo-del-cierre.js';
import {
  AperturaSinArmarParaCerrar,
  EjercicioYaCerrado,
  FaltanEnlacesDelCierre,
} from '../../../dominio/cierre/errores-de-ejercicio.js';
import {
  fotoFiscalDelEjercicio,
  type FotoFiscalDelEjercicio,
} from '../../../dominio/cierre/foto-fiscal-del-ejercicio.js';
import { hallazgosDelEjercicio, hallazgosDelMesParaElAnio } from '../../../dominio/cierre/hallazgos-del-ejercicio.js';
import { exigeMotivo, sinLoSoloAlRevisar, type HallazgoDeCierre } from '../../../dominio/cierre/revision-de-cierre.js';
import { ContabilidadSinIniciar } from '../../../dominio/errores.js';
import { MES_DE_CIERRE } from '../../../dominio/periodo.js';
import { ArmadorDeRevision } from '../cierre/armador-de-revision.js';
import { avisosDeBasesFiscales } from './avisos-de-bases-fiscales.js';
import { cifrasDelEjercicio } from './cifras-del-ejercicio.js';
import type { DependenciasDeEjercicios } from './dependencias-de-ejercicios.js';
import { LectorDelEjercicio, type EnlacesLeidos } from './lector-del-ejercicio.js';

/** El cierre de un año antes de escribirlo: lo que falta, lo que se encontró y las partidas calculadas. */
export interface CierreArmado extends EnlacesLeidos {
  faltantes: ErrorEsperado[];
  hallazgos: HallazgoDeCierre[];
  cifras: ReturnType<typeof cifrasDelEjercicio>;
  /** Nulo si no se puede calcular: año ya cerrado o enlaces incompletos. */
  calculo: CalculoDelCierre | null;
  foto: FotoFiscalDelEjercicio;
  huella: string;
  exigeMotivo: boolean;
}

const SIN_FOTO: FotoFiscalDelEjercicio = {
  tipoDePersona: null,
  regimenIva: null,
  regimenIsr: null,
  huboUtilidades: false,
};

const esLaAperturaSinArmar = (faltante: ErrorEsperado) => faltante instanceof AperturaSinArmarParaCerrar;

/** sha256 de todo lo que vio quien revisa y que cambiaría lo que se escribe (§4.1). */
function huellaDe(armado: Omit<CierreArmado, 'huella' | 'exigeMotivo'>): string {
  const { faltantes, hallazgos, cifras, calculo, foto } = armado;
  const visto = {
    faltantes: faltantes.map(({ codigo, message }) => [codigo, message]),
    hallazgos: sinLoSoloAlRevisar({ periodo: { ejercicio: 0, mes: 0 }, hallazgos, cifras }).hallazgos,
    cifras,
    destino: calculo?.traslado.destino ?? null,
    foto,
    partidas: calculo?.partidas ?? [],
  };
  return createHash('sha256').update(JSON.stringify(visto)).digest('hex');
}

const faltantesDeModulos = (pendientes: readonly PendienteDelEjercicio[]) =>
  pendientes
    .filter(({ impide }) => impide)
    .map(({ codigo, mensaje }) => new PendienteDeUnModuloEnElEjercicio(codigo, mensaje));

const hallazgosDeModulos = (pendientes: readonly PendienteDelEjercicio[]): HallazgoDeCierre[] =>
  pendientes.filter(({ impide }) => !impide).map(({ codigo, mensaje }) => ({ codigo, mensaje, nivel: 'pide_motivo' }));

/**
 * Arma el cierre de un año dentro de la transacción de quien revisa o cierra, con el candado de contabilizar tomado.
 * Primero reprocesa lo pendiente (la revisión de hoy, del período 13) y después calcula las partidas.
 */
export class ArmadorDelCierre {
  private readonly lector: LectorDelEjercicio;
  private readonly revision: ArmadorDeRevision;

  constructor(private readonly dependencias: DependenciasDeEjercicios) {
    this.lector = new LectorDelEjercicio(dependencias);
    this.revision = new ArmadorDeRevision(dependencias);
  }

  /** @throws ContabilidadSinIniciar, PeriodoAnteriorAlInicio */
  async armar(operador: Operador, ejercicio: number): Promise<CierreArmado> {
    const inicio = await this.dependencias.inicios.obtener('compartido');
    if (!inicio) throw new ContabilidadSinIniciar();
    const leidos = await this.lector.enlaces();
    const faltantes = await this.lector.faltantes(operador, { ejercicio, inicio, enlaces: leidos.enlaces });
    if (faltantes.some((faltante) => faltante instanceof EjercicioYaCerrado)) {
      return this.terminar({ ...leidos, faltantes, hallazgos: [], cifras: [], calculo: null, foto: SIN_FOTO });
    }
    const deModulos = await this.dependencias.avisosDeModulos.delEjercicio(operador, ejercicio, inicio.fecha);
    faltantes.push(...faltantesDeModulos(deModulos));
    const { revision } = await this.revision.armar(operador, { ejercicio, mes: MES_DE_CIERRE });
    const foto = fotoFiscalDelEjercicio(await this.dependencias.delEjercicio.escalonesFiscales(), ejercicio);
    const sinEnlaces = faltantes.some((faltante) => faltante instanceof FaltanEnlacesDelCierre);
    const calculo = sinEnlaces ? null : await this.calcular(ejercicio, { ...leidos, foto });
    const hallazgos = [
      ...hallazgosDelMesParaElAnio(revision.hallazgos, faltantes.some(esLaAperturaSinArmar)),
      ...(calculo ? await this.delAnio(ejercicio, { calculo, foto, leidos }) : []),
      ...hallazgosDeModulos(deModulos),
      ...(await avisosDeBasesFiscales(this.dependencias, operador, { ejercicio, foto })),
    ];
    const cifras = calculo ? cifrasDelEjercicio(calculo, leidos, await this.porAcreditar(ejercicio)) : [];
    return this.terminar({ ...leidos, faltantes, hallazgos, cifras, calculo, foto });
  }

  private terminar(armado: Omit<CierreArmado, 'huella' | 'exigeMotivo'>): CierreArmado {
    return { ...armado, huella: huellaDe(armado), exigeMotivo: exigeMotivo(armado.hallazgos) };
  }

  private async calcular(ejercicio: number, datos: EnlacesLeidos & { foto: FotoFiscalDelEjercicio }) {
    return calcularCierre({
      ejercicio,
      fechaDelTraslado: await this.dependencias.calendario.primerDiaAbierto(`${ejercicio + 1}-01-01`),
      tipoDePersona: datos.foto.tipoDePersona,
      cuentas: datos.cuentas,
      saldos: await this.lector.saldos(ejercicio),
      enlaces: datos.enlaces,
      cuentaDeIsrSobreIntereses: datos.isrSobreIntereses,
    });
  }

  private async delAnio(
    ejercicio: number,
    datos: { calculo: CalculoDelCierre; foto: FotoFiscalDelEjercicio; leidos: EnlacesLeidos },
  ): Promise<HallazgoDeCierre[]> {
    const { calculo, foto, leidos } = datos;
    const despues = await this.dependencias.delEjercicio.registradasDespues(ejercicio);
    return hallazgosDelEjercicio({
      foto,
      resultadoCentavos: calculo.resultadoCentavos,
      isrCentavos: calculo.isrCentavos,
      capitalId: leidos.enlaces.capital?.id ?? null,
      retiros: calculo.retiros,
      registradosDespues: {
        cantidad: despues.length,
        totalCentavos: despues.reduce((suma, { totalCentavos }) => suma + totalCentavos, 0),
      },
    });
  }

  /** Lo que el ajuste del impuesto no debe olvidar (§4.3, M3); solo lo que tiene cuenta enlazada. */
  private async porAcreditar(ejercicio: number): Promise<string | null> {
    const { enlaces, estados } = this.dependencias;
    const cuentaId = await enlaces.cuentaDe('isr_retenido_por_acreditar', null);
    if (!cuentaId) return null;
    return deCentavos((await estados.saldosAFecha(`${ejercicio}-12-31`)).get(cuentaId) ?? 0);
  }
}
