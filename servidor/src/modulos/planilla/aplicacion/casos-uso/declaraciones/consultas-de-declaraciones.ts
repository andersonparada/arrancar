import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import {
  avisoDeIgssPendiente,
  avisoDeIsrPendiente,
  mesAnteriorA,
  type AvisoDeDeclaracion,
} from '../../../dominio/declaraciones/avisos-de-declaracion.js';
import type { EstadoDeDeclaracion } from '../../../dominio/declaraciones/datos-de-declaracion.js';
import type { DeclaracionDto } from '../../dto/declaracion.dto.js';
import type { VistaDeMontos } from '../../dto/planilla.dto.js';
import type { DependenciasDeDeclaraciones } from './dependencias-de-declaraciones.js';
import { fichaDeLaDeclaracion, fichaDeLaDeclaracionPorId } from './ficha-de-la-declaracion.js';

type Lectura = Pick<DependenciasDeDeclaraciones, 'unidadDeTrabajo' | 'declaraciones' | 'consultas'>;

/** Las declaraciones de la empresa (las más recientes primero). */
export class ListarDeclaraciones {
  constructor(private readonly dependencias: Lectura) {}

  ejecutar(
    operador: Operador,
    datos: { estado?: EstadoDeDeclaracion | undefined; vista: VistaDeMontos },
  ): Promise<DeclaracionDto[]> {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const lista = await consultas.listar(datos.estado ? { estado: datos.estado } : {});
      return Promise.all(lista.map((declaracion) => fichaDeLaDeclaracion(this.dependencias, declaracion, datos)));
    });
  }
}

/** Una declaración con sus altas, bajas y avisos. @throws RecursoNoEncontrado */
export class ObtenerDeclaracion {
  constructor(private readonly dependencias: Lectura) {}

  ejecutar(operador: Operador, datos: { declaracionId: string; vista: VistaDeMontos }): Promise<DeclaracionDto> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, () =>
      fichaDeLaDeclaracionPorId(this.dependencias, datos.declaracionId, datos),
    );
  }
}

type LecturaDeAvisos = Pick<
  DependenciasDeDeclaraciones,
  'unidadDeTrabajo' | 'declaraciones' | 'pagosDeIsr' | 'consultas' | 'politicas' | 'reloj'
>;

/**
 * Lo que la empresa tiene pendiente con el IGSS y la SAT: desde el día configurado, la declaración del mes anterior que
 * no está presentada y el ISR retenido del mes anterior que no tiene pago. Sin cifras de dinero.
 */
export class ConsultarAvisosDeDeclaraciones {
  constructor(private readonly dependencias: LecturaDeAvisos) {}

  ejecutar(operador: Operador): Promise<AvisoDeDeclaracion[]> {
    const { unidadDeTrabajo, declaraciones, pagosDeIsr, consultas, politicas, reloj } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const hoy = await reloj.hoy(operador);
      const mes = mesAnteriorA(hoy);
      const igss = avisoDeIgssPendiente({
        hoy,
        diaDeAviso: await politicas.diaDeAvisoDelIgss(operador),
        trabajadoresDelMesAnterior: (await consultas.resumenDelMes(mes)).trabajadores,
        estado: (await declaraciones.delMes(mes))?.estado ?? null,
      });
      const isr = avisoDeIsrPendiente({
        hoy,
        diaDeAviso: await politicas.diaDeAvisoDelIsr(operador),
        retenidoCentavos: await consultas.isrRetenidoDelMes(mes),
        conPago: (await pagosDeIsr.vigenteDelMes(mes)) !== null,
      });
      return [igss, isr].filter((aviso): aviso is AvisoDeDeclaracion => aviso !== null);
    });
  }
}
