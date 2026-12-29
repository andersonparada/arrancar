import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import {
  cuadreDeLaPuente,
  diaAnterior,
  type AperturaDeModulo,
  type CuentaDelDesglose,
} from '../../../dominio/apertura.js';
import { avisoDeResultados } from '../../../dominio/cierre/resultados-de-la-apertura.js';
import type { AperturaDeModuloDto, VistaPreviaDeAperturasDto } from '../../dto/apertura.dto.js';
import { descripcionDeLaResuelta, REVISE_LO_RESUELTO } from '../../anulaciones-resueltas.js';
import { ArmadorDeLineasDeApertura } from './armador-de-lineas-de-apertura.js';
import { aperturasDeLosModulos, type DependenciasDeApertura } from './dependencias-de-apertura.js';
import { perdidasDeModulosApagados, type PerdidaDeModulo } from './modulos-apagados.js';

function desgloseADto({ rol, llave, etiqueta, cargaInicialCentavos, totalCentavos }: CuentaDelDesglose) {
  return {
    rol,
    llave,
    etiqueta,
    cargaInicial: deCentavos(cargaInicialCentavos),
    movimientosPosteriores: deCentavos(totalCentavos - cargaInicialCentavos),
    total: deCentavos(totalCentavos),
  };
}

function aDto(apertura: AperturaDeModulo): AperturaDeModuloDto {
  return {
    modulo: apertura.modulo,
    nombreDelModulo: apertura.nombreDelModulo,
    saldoNeto: deCentavos(apertura.saldoNetoCentavos),
    lineas: apertura.lineas.map(({ rol, llave, descripcion, debe, haber }) => ({
      rol,
      llave,
      etiqueta: descripcion,
      debe: deCentavos(debe),
      haber: deCentavos(haber),
    })),
    pendientes: apertura.pendientes,
    desglose: apertura.desglose?.map(desgloseADto) ?? null,
  };
}

/** Una entrada sin saldos por cada módulo apagado del que algo no entrará: la pantalla muestra sus pendientes. */
function perdidasADto(perdidas: readonly PerdidaDeModulo[]): AperturaDeModuloDto[] {
  const porModulo = new Map<string, AperturaDeModuloDto>();
  for (const { modulo, nombreDelModulo, aviso } of perdidas) {
    const entrada = porModulo.get(modulo) ?? {
      modulo,
      nombreDelModulo,
      saldoNeto: '0.00',
      lineas: [],
      pendientes: [],
      desglose: null,
    };
    porModulo.set(modulo, { ...entrada, pendientes: [...entrada.pendientes, aviso] });
  }
  return [...porModulo.values()];
}

function puenteADto(cuadre: ReturnType<typeof cuadreDeLaPuente>): VistaPreviaDeAperturasDto['puente'] {
  return {
    deLosModulos: deCentavos(cuadre.deLosModulosCentavos),
    efectivoContado: deCentavos(cuadre.efectivoContadoCentavos),
    delContador: deCentavos(cuadre.delContadorCentavos),
    diferencia: deCentavos(cuadre.diferenciaCentavos),
    hayPartidaDelContador: cuadre.hayPartidaDelContador,
  };
}

/**
 * Lo que armarían las aperturas de los módulos si la contabilidad empezara en esa fecha (`inicio.ver`): no escribe nada.
 * Es la vista previa del inicio en una fecha posterior (caso b) antes de confirmar.
 */
export class VistaPreviaDeAperturas {
  constructor(private readonly dependencias: DependenciasDeApertura) {}

  ejecutar(operador: Operador, fechaDeInicio: string): Promise<VistaPreviaDeAperturasDto> {
    const { unidadDeTrabajo, apertura, enlaces } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const armador = new ArmadorDeLineasDeApertura(enlaces);
      const aperturas = await aperturasDeLosModulos(this.dependencias, { operador, fechaDeInicio });
      const cuadre = cuadreDeLaPuente(aperturas, {
        contador: await apertura.partidaDelContador(await armador.puente()),
        efectivoContadoCentavos: await apertura.efectivoContadoAlIniciar(),
      });
      return {
        fechaDeInicio,
        fechaDeCorte: diaAnterior(fechaDeInicio),
        avisoDeResultados: await this.deLosResultados(fechaDeInicio),
        modulos: [...aperturas.map(aDto), ...(await this.perdidas(operador))],
        puente: puenteADto(cuadre),
        sinEnlace: await armador.sinEnlace(aperturas.flatMap(({ lineas }) => lineas)),
        resueltasAMano: await this.resueltas(),
      };
    });
  }

  private async deLosResultados(fechaDeInicio: string): Promise<string | null> {
    const resultados = await this.dependencias.apertura.resultadosDeLaApertura();
    return avisoDeResultados(fechaDeInicio, resultados)?.mensaje ?? null;
  }

  private async resueltas(): Promise<VistaPreviaDeAperturasDto['resueltasAMano']> {
    const casos = (await this.dependencias.resueltas.listar()).map(descripcionDeLaResuelta);
    return { casos, aviso: casos.length > 0 ? REVISE_LO_RESUELTO : null };
  }

  /** Con la apertura armada no hay nada que perder al armar: no se avisa. */
  private async perdidas(operador: Operador): Promise<AperturaDeModuloDto[]> {
    const inicio = await this.dependencias.inicios.obtener();
    if (inicio?.tieneLaAperturaArmada) return [];
    const antesDe = 'armar la apertura';
    return perdidasADto(await perdidasDeModulosApagados(this.dependencias, operador, { antesDe, conTardias: true }));
  }
}
