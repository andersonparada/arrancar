import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { avisosDelOrdeno } from '../../../dominio/avisos-de-leche.js';
import { exigirFechaNoFutura } from '../../../dominio/fecha-no-futura.js';
import { exigirEspecieUsable } from '../../../dominio/habilitacion-de-especies.js';
import { aCentilitros } from '../../../dominio/litros.js';
import type { DatosDeOrdeno, EntregaDeLeche } from '../../../dominio/ordeno.js';
import type { OrdenoDto, SolicitudDeCorreccionDeOrdeno, SolicitudDeEntrega } from '../../dto/leche.dto.js';
import type { DependenciasDeOrdenos } from './dependencias-de-leche.js';

type Usadas = Pick<DependenciasDeOrdenos, 'terceros' | 'configuracion' | 'reloj' | 'aplicaciones' | 'regimen'>;

/**
 * Lo que registrar y corregir un ordeño tienen en común: revisar lo que depende del entorno (hoy, las especies
 * habilitadas, el nombre del comprador) y armar los avisos que no bloquean.
 */
export class PreparadorDeOrdeno {
  constructor(private readonly dependencias: Usadas) {}

  /**
   * Los datos del ordeño listos para el dominio: fecha no futura, especie habilitada y entregas con el nombre de su
   * comprador (del tercero, nunca del cuerpo de la solicitud cuando hay tercero).
   * @throws FechaFutura o EspecieNoHabilitada si no cumple; RecursoNoEncontrado si un comprador no existe.
   */
  async datos(operador: Operador, solicitud: SolicitudDeCorreccionDeOrdeno): Promise<DatosDeOrdeno> {
    const { reloj, configuracion } = this.dependencias;
    exigirFechaNoFutura(solicitud.fecha, await reloj.hoy(operador), 'Fecha del ordeño');
    exigirEspecieUsable(solicitud.especie, await configuracion.especiesHabilitadas(operador));
    const entregas: EntregaDeLeche[] = [];
    for (const entrega of solicitud.entregas) entregas.push(await this.entrega(entrega));
    return { ...solicitud, entregas };
  }

  /** Lo que el ordeño le avisa a quien lo captura: consumo gravado (régimen general) y hembras en retiro. */
  async avisos(operador: Operador, ordeno: OrdenoDto): Promise<string[]> {
    const { aplicaciones, regimen } = this.dependencias;
    const { fecha, localidadId, especie, litrosConsumoInterno, litrosDescartados } = ordeno;
    const enRetiro = await aplicaciones.enRetiro(fecha, { clase: 'leche', localidadId, especie });
    const conConsumo = aCentilitros(litrosConsumoInterno) > 0;
    return avisosDelOrdeno({
      litrosConsumoInterno,
      litrosDescartados,
      hembrasEnRetiro: enRetiro.length,
      regimenGeneral: conConsumo && (await regimen.esGeneral(operador, fecha)),
    });
  }

  private async entrega(entrega: SolicitudDeEntrega): Promise<EntregaDeLeche> {
    const { compradorId, litros, referencia } = entrega;
    const comprador = compradorId ? await this.dependencias.terceros.nombreDe(compradorId) : (entrega.comprador ?? '');
    return { compradorId, comprador, litros, referencia };
  }
}
