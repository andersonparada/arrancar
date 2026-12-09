import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { FormatoDeLaChequeraDto } from '../../dto/formato-de-chequera.dto.js';
import { armarHojaDePrueba, type PruebaDeAlineacionDto } from '../../formatos-de-cheque/hoja-de-prueba.js';
import { ResolutorDeFormatoDeChequera } from '../../formatos-de-cheque/resolutor-de-formato-de-chequera.js';
import { chequeraExistente } from './dependencias-de-chequeras.js';
import {
  capasGuardadasDe,
  type DependenciasDelFormatoDeLaChequera,
} from './dependencias-del-formato-de-la-chequera.js';

/** Las tres capas del formato de una chequera, el resultado, la huella y si está probado (y por qué no). */
export class ObtenerFormatoDeLaChequera {
  private readonly resolutor: ResolutorDeFormatoDeChequera;

  constructor(private readonly dependencias: DependenciasDelFormatoDeLaChequera) {
    this.resolutor = new ResolutorDeFormatoDeChequera(dependencias.repositorioDeFormatos, dependencias.plantillas);
  }

  /**
   * @throws RecursoNoEncontrado si la chequera no existe o no es de la empresa.
   * @throws ChequeraSinFormatoDeImpresion si no tiene formato; FormatoDeChequeDañado si alguna capa dejó de valer.
   */
  ejecutar(operador: Operador, chequeraId: string): Promise<FormatoDeLaChequeraDto> {
    const { unidadDeTrabajo, repositorio } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const chequera = await chequeraExistente(repositorio, chequeraId);
      const { formato, motivo, ...resuelto } = await this.resolutor.resolver(capasGuardadasDe(chequera));
      return {
        chequeraId,
        nombre: resuelto.nombre,
        base: resuelto.base,
        capas: resuelto.capas,
        resuelto: formato,
        origenes: resuelto.origenes,
        huella: resuelto.huella,
        probado: resuelto.probado,
        motivoSinProbar: motivo,
        huerfanos: resuelto.huerfanos,
        avisos: resuelto.avisos,
      };
    });
  }
}

/** La hoja de prueba de la chequera con sus tres capas (§13.6): no marca nada ni gasta cheques. */
export class ArmarPruebaDeLaChequera {
  private readonly resolutor: ResolutorDeFormatoDeChequera;

  constructor(private readonly dependencias: DependenciasDelFormatoDeLaChequera) {
    this.resolutor = new ResolutorDeFormatoDeChequera(dependencias.repositorioDeFormatos, dependencias.plantillas);
  }

  /**
   * @throws RecursoNoEncontrado si la chequera no existe; ChequeraSinFormatoDeImpresion si no tiene formato.
   * @throws FormatoDeChequeDañado, BeneficiarioNoCabe, MontoEnLetrasNoCabe o MontoEnNumerosNoCabe si el formato no sirve.
   */
  ejecutar(operador: Operador, chequeraId: string): Promise<PruebaDeAlineacionDto> {
    const { unidadDeTrabajo, repositorio, reloj, lugarDeEmision } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const chequera = await chequeraExistente(repositorio, chequeraId);
      const { nombre, probado, formato } = await this.resolutor.resolver(capasGuardadasDe(chequera));
      const fecha = await reloj.hoy(operador);
      return armarHojaDePrueba({ nombre, probado, formato, fecha, lugar: await lugarDeEmision.de(operador) });
    });
  }
}
