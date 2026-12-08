import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { armarHojaDePrueba, type PruebaDeAlineacionDto } from '../../formatos-de-cheque/hoja-de-prueba.js';
import { exigirSoporte, type DependenciasDePlantillasDeCheque } from './dependencias-de-plantillas-de-cheque.js';

const ZONA_HORARIA_DE_LA_INSTALACION = 'America/Guatemala';
const LUGAR_DE_LA_HOJA = 'Guatemala';

/** Soporte no tiene empresa: la fecha de la hoja es la de hoy en Guatemala (`en-CA` escribe `AAAA-MM-DD`). */
const hoyEnGuatemala = (): string =>
  new Date().toLocaleDateString('en-CA', { timeZone: ZONA_HORARIA_DE_LA_INSTALACION });

/** La hoja de prueba de una versión de una base (también de una inactiva o vieja), con datos de muestra. */
export class ArmarPruebaDeVersion {
  constructor(private readonly dependencias: DependenciasDePlantillasDeCheque) {}

  /**
   * @throws AccesoDenegado si quien llama no es de soporte.
   * @throws RecursoNoEncontrado si no existe la base o la versión.
   * @throws BeneficiarioNoCabe, MontoEnLetrasNoCabe o MontoEnNumerosNoCabe si el formato no sirve.
   */
  async ejecutar(operador: Operador, referencia: { clave: string; numero: number }): Promise<PruebaDeAlineacionDto> {
    exigirSoporte(operador);
    const { unidadDeTrabajo, repositorio } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const version = await repositorio.version(referencia.clave, referencia.numero);
      if (!version) throw new RecursoNoEncontrado('La versión de la plantilla de cheque');
      const { nombre, formato } = version;
      return armarHojaDePrueba({ nombre, probado: false, formato, fecha: hoyEnGuatemala(), lugar: LUGAR_DE_LA_HOJA });
    });
  }
}
