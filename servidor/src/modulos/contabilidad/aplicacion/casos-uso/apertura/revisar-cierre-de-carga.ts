import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { HallazgoDeCierre, RevisionDeCierreDeModulo } from '../../../../core/contratos/empresas.contratos.js';
import { cuadreDeLaPuente, type AperturaDeModulo } from '../../../dominio/apertura.js';
import type { InicioContable } from '../../../dominio/inicio.js';
import { avisoDeResueltas } from '../../anulaciones-resueltas.js';
import type { AnulacionResueltaAMano } from '../../puertos/anulaciones-resueltas.js';
import { revisionDeLaApertura } from '../../revision-de-apertura.js';
import { ArmadorDeLineasDeApertura } from './armador-de-lineas-de-apertura.js';
import { aperturasDeLosModulos, type DependenciasDeApertura } from './dependencias-de-apertura.js';
import { inicioDesfasadoDeLaCarga } from './inicio-segun-la-carga.js';
import { perdidasDeModulosApagados } from './modulos-apagados.js';

/** Con él, cerrar la carga (que arma otra vez) pide un motivo. */
const hallazgoDeResueltas = (resueltas: readonly AnulacionResueltaAMano[]): HallazgoDeCierre => ({
  codigo: 'anulaciones_resueltas_a_mano',
  nivel: 'pide_motivo',
  mensaje: avisoDeResueltas(resueltas),
  registro: null,
});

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
    const contador = await apertura.partidaDelContador(await armador.puente());
    const efectivoContadoCentavos = await apertura.efectivoContadoAlIniciar();
    const revision = revisionDeLaApertura({
      fechaDeInicio: inicio.fecha,
      aperturas,
      cuadre: cuadreDeLaPuente(aperturas, { contador, efectivoContadoCentavos }),
      sinEnlace: await this.sinEnlace(armador, aperturas),
      fechaDeLaCargaSiDifiere: inicioDesfasadoDeLaCarga(inicio, fechaDeLaCarga) ? fechaDeLaCarga : null,
      perdidas: await perdidasDeModulosApagados(this.dependencias, operador, {
        antesDe: 'cerrar la carga',
        conTardias: !inicio.tieneLaAperturaArmada,
      }),
    });
    const resueltas = await this.dependencias.resueltas.listar();
    if (resueltas.length === 0 || inicio.tieneLaAperturaArmada) return revision;
    return { ...revision, hallazgos: [...revision.hallazgos, hallazgoDeResueltas(resueltas)] };
  }

  private sinEnlace(armador: ArmadorDeLineasDeApertura, aperturas: readonly AperturaDeModulo[]): Promise<string[]> {
    return armador.sinEnlace(aperturas.flatMap(({ lineas }) => lineas));
  }
}
