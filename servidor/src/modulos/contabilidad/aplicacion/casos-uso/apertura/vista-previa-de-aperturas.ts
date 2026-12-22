import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import {
  cuadreDeLaPuente,
  diaAnterior,
  type AperturaDeModulo,
  type CuentaDelDesglose,
} from '../../../dominio/apertura.js';
import type { AperturaDeModuloDto, VistaPreviaDeAperturasDto } from '../../dto/apertura.dto.js';
import { ArmadorDeLineasDeApertura } from './armador-de-lineas-de-apertura.js';
import { aperturasDeLosModulos, type DependenciasDeApertura } from './dependencias-de-apertura.js';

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
        modulos: aperturas.map(aDto),
        puente: {
          deLosModulos: deCentavos(cuadre.deLosModulosCentavos),
          delContador: deCentavos(cuadre.delContadorCentavos),
          diferencia: deCentavos(cuadre.diferenciaCentavos),
          hayPartidaDelContador: cuadre.hayPartidaDelContador,
        },
        sinEnlace: await armador.sinEnlace(aperturas.flatMap(({ lineas }) => lineas)),
      };
    });
  }
}
