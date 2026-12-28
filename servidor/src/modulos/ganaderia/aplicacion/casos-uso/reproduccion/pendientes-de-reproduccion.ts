import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { PendientesDeReproduccionDto } from '../../dto/pendientes-de-reproduccion.dto.js';
import type { ConfiguracionDeGanaderia } from '../../puertos/configuracion-de-ganaderia.js';
import type { ConsultasDePendientesDeReproduccion } from '../../puertos/consultas-de-pendientes-de-reproduccion.js';
import { armarPendientesDeReproduccion } from './armar-pendientes-de-reproduccion.js';

export interface DependenciasDePendientesDeReproduccion {
  unidadDeTrabajo: UnidadDeTrabajo;
  consultasDePendientes: ConsultasDePendientesDeReproduccion;
  configuracion: ConfiguracionDeGanaderia;
  reloj: Reloj;
}

export class PendientesDeReproduccion {
  constructor(private readonly dependencias: DependenciasDePendientesDeReproduccion) {}

  /**
   * Las hembras del hato (de las fincas que el operador ve) a las que toca palpar o secar, los próximos partos y las crías a las que ya toca el destete,
   * según los días configurados por especie.
   */
  ejecutar(operador: Operador): Promise<PendientesDeReproduccionDto> {
    const { unidadDeTrabajo, consultasDePendientes, configuracion, reloj } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const hembras = await consultasDePendientes.hembrasEnElHato();
      const parametros = {
        diasParaDiagnostico: await configuracion.parametro(operador, 'diasParaDiagnostico'),
        diasAntesDelPartoParaSecar: await configuracion.parametro(operador, 'diasAntesDelPartoParaSecar'),
        diasDeDestete: await configuracion.parametro(operador, 'diasDeDestete'),
        diasDeGestacion: await configuracion.parametro(operador, 'diasDeGestacion'),
      };
      const crias = await consultasDePendientes.criasEnElHato();
      const camadas = await consultasDePendientes.partosDeCamada();
      return armarPendientesDeReproduccion({ hembras, crias, camadas, hoy: await reloj.hoy(operador) }, parametros);
    });
  }
}
