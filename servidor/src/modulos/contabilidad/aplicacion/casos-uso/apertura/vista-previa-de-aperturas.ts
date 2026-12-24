import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import {
  cuadreDeLaPuente,
  diaAnterior,
  type AperturaDeModulo,
  type CuentaDelDesglose,
} from '../../../dominio/apertura.js';
import type { AperturaDeModuloDto, VistaPreviaDeAperturasDto } from '../../dto/apertura.dto.js';
import { descripcionDeLaResuelta, REVISE_LO_RESUELTO } from '../../anulaciones-resueltas.js';
import { avisoDeAperturaCancelada } from '../../revision-de-apertura.js';
import { ArmadorDeLineasDeApertura } from './armador-de-lineas-de-apertura.js';
import { aperturasDeLosModulos, type DependenciasDeApertura } from './dependencias-de-apertura.js';
import { aperturasQueNoSeArmaran } from './modulos-apagados.js';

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

/** Una entrada sin saldos por cada módulo apagado cuya apertura se canceló: la pantalla muestra su pendiente. */
function perdidaADto({ modulo, nombreDelModulo }: { modulo: string; nombreDelModulo: string }): AperturaDeModuloDto {
  const pendientes = [avisoDeAperturaCancelada('armar la apertura')];
  return { modulo, nombreDelModulo, saldoNeto: '0.00', lineas: [], pendientes, desglose: null };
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
      const cuadre = cuadreDeLaPuente(aperturas, await apertura.partidaDelContador(await armador.puente()));
      return {
        fechaDeInicio,
        fechaDeCorte: diaAnterior(fechaDeInicio),
        modulos: [...aperturas.map(aDto), ...(await this.perdidas(operador))],
        puente: {
          deLosModulos: deCentavos(cuadre.deLosModulosCentavos),
          delContador: deCentavos(cuadre.delContadorCentavos),
          diferencia: deCentavos(cuadre.diferenciaCentavos),
          hayPartidaDelContador: cuadre.hayPartidaDelContador,
        },
        sinEnlace: await armador.sinEnlace(aperturas.flatMap(({ lineas }) => lineas)),
        resueltasAMano: await this.resueltas(),
      };
    });
  }

  private async resueltas(): Promise<VistaPreviaDeAperturasDto['resueltasAMano']> {
    const inicio = await this.dependencias.inicios.obtener();
    if (inicio?.tieneLaAperturaArmada) return { casos: [], aviso: null };
    const casos = (await this.dependencias.resueltas.listar()).map(descripcionDeLaResuelta);
    return { casos, aviso: casos.length > 0 ? REVISE_LO_RESUELTO : null };
  }

  /** Con la apertura armada no hay nada que perder al armar: no se avisa. */
  private async perdidas(operador: Operador): Promise<AperturaDeModuloDto[]> {
    const inicio = await this.dependencias.inicios.obtener();
    if (inicio?.tieneLaAperturaArmada) return [];
    return (await aperturasQueNoSeArmaran(this.dependencias, operador)).map(perdidaADto);
  }
}
