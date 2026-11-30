import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { RevisionDeCierreDeModulo } from '../../../../core/contratos/empresas.contratos.js';
import { cuadreDeLaPuente, type AperturaDeModulo } from '../../../dominio/apertura.js';
import type { InicioContable } from '../../../dominio/inicio.js';
import { revisionDeLaApertura } from '../../revision-de-apertura.js';
import { ArmadorDeLineasDeApertura } from './armador-de-lineas-de-apertura.js';
import { aperturasDeLosModulos, type DependenciasDeApertura } from './dependencias-de-apertura.js';

/** La contabilidad empieza «desde la carga» pero en otra fecha que la carga: hay que corregir el inicio. */
export function inicioDesfasadoDeLaCarga(inicio: InicioContable, fechaDeLaCarga: string): boolean {
  const { fecha, caso } = inicio.instantanea();
  return caso === 'desde_la_carga' && fecha !== fechaDeLaCarga;
}

/**
 * Responde `empresas.revisar_cierre_de_carga` (antes de cerrar la carga inicial): con los saldos que dirían los módulos
 * y la partida de apertura que escribió el contador, calcula lo que quedaría en la puente (§3.6). Si no da cero, pide
 * motivo para cerrar. Sin la contabilidad iniciada no dice nada. No escribe: corre dentro de la transacción de quien
 * revisa o cierra.
 */
export class RevisarCierreDeCarga {
  constructor(private readonly dependencias: DependenciasDeApertura) {}

  ejecutar(operador: Operador, datos: { fechaDeInicio: string }): Promise<RevisionDeCierreDeModulo | null> {
    const { unidadDeTrabajo, inicios } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const inicio = await inicios.obtener('compartido');
      if (!inicio) return null;
      return this.revisar(operador, { inicio, fechaDeLaCarga: datos.fechaDeInicio });
    });
  }

  private async revisar(
    operador: Operador,
    { inicio, fechaDeLaCarga }: { inicio: InicioContable; fechaDeLaCarga: string },
  ): Promise<RevisionDeCierreDeModulo> {
    const { apertura, enlaces } = this.dependencias;
    const armador = new ArmadorDeLineasDeApertura(enlaces);
    const aperturas = await aperturasDeLosModulos(this.dependencias, { operador, fechaDeInicio: inicio.fecha });
    const delContador = await apertura.partidaDelContador(await armador.puente());
    return revisionDeLaApertura({
      fechaDeInicio: inicio.fecha,
      aperturas,
      cuadre: cuadreDeLaPuente(aperturas, delContador),
      sinEnlace: await this.sinEnlace(armador, aperturas),
      fechaDeLaCargaSiDifiere: inicioDesfasadoDeLaCarga(inicio, fechaDeLaCarga) ? fechaDeLaCarga : null,
    });
  }

  private sinEnlace(armador: ArmadorDeLineasDeApertura, aperturas: readonly AperturaDeModulo[]): Promise<string[]> {
    return armador.sinEnlace(aperturas.flatMap(({ lineas }) => lineas));
  }
}
