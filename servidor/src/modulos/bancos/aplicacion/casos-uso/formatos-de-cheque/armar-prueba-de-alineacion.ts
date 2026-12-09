import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { FormatoDeCheque } from '../../../dominio/formatos-de-cheque/tipos.js';
import { versionDeLaBase } from '../../formatos-de-cheque/bases-de-cheque.js';
import { armarHojaDePrueba, type PruebaDeAlineacionDto } from '../../formatos-de-cheque/hoja-de-prueba.js';
import { PresentadorDeFormatos } from '../../formatos-de-cheque/presentador-de-formatos.js';
import { resolverFormatoGuardado } from '../../formatos-de-cheque/resolucion-de-formato.js';
import type { DependenciasDeFormatosDeCheque } from './dependencias-de-formatos-de-cheque.js';

export type { PruebaDeAlineacionDto } from '../../formatos-de-cheque/hoja-de-prueba.js';

/**
 * Arma la hoja de prueba de alineación: se imprime en una hoja en blanco, se pone sobre un cheque contra la luz y se
 * corrigen el desplazamiento o las posiciones. No marca nada ni gasta cheques.
 */
export class ArmarPruebaDeAlineacion {
  private readonly presentador: PresentadorDeFormatos;

  constructor(private readonly dependencias: DependenciasDeFormatosDeCheque) {
    this.presentador = new PresentadorDeFormatos(dependencias.plantillas);
  }

  /**
   * @throws RecursoNoEncontrado si no existe o no es de la cuenta.
   * @throws FormatoDeChequeDañado, BeneficiarioNoCabe, MontoEnLetrasNoCabe o MontoEnNumerosNoCabe si el formato no sirve.
   */
  deUnFormato(operador: Operador, formatoId: string): Promise<PruebaDeAlineacionDto> {
    const { unidadDeTrabajo, consultas, plantillas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const guardado = await consultas.obtener(formatoId);
      const base = await versionDeLaBase(plantillas, { clave: guardado.base, numero: guardado.versionDeBase });
      const resuelto = resolverFormatoGuardado({
        nombre: guardado.nombre,
        base: base.formato,
        ajustes: guardado.ajustes,
      });
      const { probado } = await this.presentador.presentarUno(guardado);
      return this.armar(operador, { nombre: guardado.nombre, probado, formato: resuelto });
    });
  }

  /** @throws RecursoNoEncontrado si no hay una base activa con esa clave. */
  deUnaPlantilla(operador: Operador, clave: string): Promise<PruebaDeAlineacionDto> {
    const { unidadDeTrabajo, plantillas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const ultima = await plantillas.ultimaVersion(clave);
      if (!ultima?.activa) throw new RecursoNoEncontrado('La plantilla de cheque');
      return this.armar(operador, { nombre: ultima.nombre, probado: false, formato: ultima.formato });
    });
  }

  private async armar(
    operador: Operador,
    { nombre, probado, formato }: { nombre: string; probado: boolean; formato: FormatoDeCheque },
  ): Promise<PruebaDeAlineacionDto> {
    const { reloj, lugarDeEmision } = this.dependencias;
    const fecha = await reloj.hoy(operador);
    return armarHojaDePrueba({ nombre, probado, formato, fecha, lugar: await lugarDeEmision.de(operador) });
  }
}
