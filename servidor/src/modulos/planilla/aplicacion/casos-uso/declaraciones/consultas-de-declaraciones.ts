import { unoPorUno } from '../../../../core/compartido/aplicacion/concurrencia.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import {
  avisoDeAlcanceParcial,
  avisoDeIgssPendiente,
  avisoDeIsrConDiferencia,
  avisoDeIsrPendiente,
  mesAnteriorA,
  type AvisoDeDeclaracion,
} from '../../../dominio/declaraciones/avisos-de-declaracion.js';
import type { EstadoDeDeclaracion } from '../../../dominio/declaraciones/datos-de-declaracion.js';
import type { DeclaracionDto } from '../../dto/declaracion.dto.js';
import type { VistaDeMontos } from '../../dto/planilla.dto.js';
import { proyectarCuotaMinima, type CuotaMinimaDto } from '../../dto/cuota-minima.dto.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { alcanceRestringido, exigirAlcanceDeDeclaracion } from './alcance-de-declaraciones.js';
import type { DependenciasDeDeclaraciones } from './dependencias-de-declaraciones.js';
import { fichaDeLaDeclaracion, fichaDeLaDeclaracionPorId } from './ficha-de-la-declaracion.js';

type Lectura = Pick<DependenciasDeDeclaraciones, 'unidadDeTrabajo' | 'declaraciones' | 'consultas' | 'politicas'>;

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
      const opciones = { ...datos, sinCifras: await alcanceRestringido(this.dependencias, operador) };
      return unoPorUno(lista, (declaracion) => fichaDeLaDeclaracion(this.dependencias, declaracion, opciones));
    });
  }
}

/** Una declaración con sus altas, bajas y avisos. @throws RecursoNoEncontrado */
export class ObtenerDeclaracion {
  constructor(private readonly dependencias: Lectura) {}

  ejecutar(operador: Operador, datos: { declaracionId: string; vista: VistaDeMontos }): Promise<DeclaracionDto> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const sinCifras = await alcanceRestringido(this.dependencias, operador);
      return fichaDeLaDeclaracionPorId(this.dependencias, datos.declaracionId, { ...datos, sinCifras });
    });
  }
}

type LecturaDeAvisos = Pick<
  DependenciasDeDeclaraciones,
  'unidadDeTrabajo' | 'declaraciones' | 'pagosDeIsr' | 'consultas' | 'politicas' | 'reloj'
>;

/**
 * Lo que la empresa tiene pendiente con el IGSS y la SAT: desde el día configurado, la declaración del mes anterior que
 * no está pagada, el ISR retenido del mes anterior que no tiene pago y los pagos de ISR vigentes de los últimos meses
 * cuyo retenido cambió después de pagar. Sin cifras de dinero.
 */
export class ConsultarAvisosDeDeclaraciones {
  constructor(private readonly dependencias: LecturaDeAvisos) {}

  ejecutar(operador: Operador): Promise<AvisoDeDeclaracion[]> {
    const { unidadDeTrabajo, reloj } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const mes = mesAnteriorA(await reloj.hoy(operador));
      const avisos = [await this.avisoDelIgss(operador, mes), await this.avisoDelIsr(operador, mes)];
      const nota = (await alcanceRestringido(this.dependencias, operador)) ? avisoDeAlcanceParcial() : null;
      return [...avisos, ...(await this.avisosDeDiferencia(operador)), nota].filter(
        (aviso): aviso is AvisoDeDeclaracion => aviso !== null,
      );
    });
  }

  private async avisoDelIgss(operador: Operador, mes: string): Promise<AvisoDeDeclaracion | null> {
    const { declaraciones, consultas, politicas, reloj } = this.dependencias;
    return avisoDeIgssPendiente({
      hoy: await reloj.hoy(operador),
      diaDeAviso: await politicas.diaDeAvisoDelIgss(operador),
      trabajadoresDelMesAnterior: (await consultas.resumenDelMes(mes)).trabajadores,
      estado: (await declaraciones.delMes(mes))?.estado ?? null,
    });
  }

  private async avisoDelIsr(operador: Operador, mes: string): Promise<AvisoDeDeclaracion | null> {
    const { pagosDeIsr, consultas, politicas, reloj } = this.dependencias;
    return avisoDeIsrPendiente({
      hoy: await reloj.hoy(operador),
      diaDeAviso: await politicas.diaDeAvisoDelIsr(operador),
      retenidoCentavos: await consultas.isrRetenidoDelMes(mes, await politicas.mesDeRetencionDelIsr(operador)),
      conPago: (await pagosDeIsr.vigenteDelMes(mes)) !== null,
    });
  }

  /** Los últimos doce pagos vigentes de ISR contra lo que hoy suman las planillas de su mes. */
  private async avisosDeDiferencia(operador: Operador): Promise<Array<AvisoDeDeclaracion | null>> {
    const { pagosDeIsr, consultas, politicas } = this.dependencias;
    const por = await politicas.mesDeRetencionDelIsr(operador);
    const vigentes = (await pagosDeIsr.listar()).filter((pago) => pago.estado === 'vigente').slice(0, 12);
    return unoPorUno(vigentes, async (pago) =>
      avisoDeIsrConDiferencia({
        mes: pago.mes,
        retenidoCentavos: await consultas.isrRetenidoDelMes(pago.mes, por),
        pagadoCentavos: pago.montoCentavos,
      }),
    );
  }
}

type LecturaDelDetalle = Pick<
  DependenciasDeDeclaraciones,
  'unidadDeTrabajo' | 'declaraciones' | 'ajustes' | 'consultas' | 'politicas'
>;

/**
 * El estimado por persona de una declaración, como quedó al prepararla. Lleva salarios: quien no ve la empresa entera no
 * lo recibe. @throws RecursoNoEncontrado, DeclaracionFueraDeAlcance
 */
export class ObtenerCuotaMinima {
  constructor(private readonly dependencias: LecturaDelDetalle) {}

  ejecutar(operador: Operador, datos: { declaracionId: string; vista: VistaDeMontos }): Promise<CuotaMinimaDto> {
    const { unidadDeTrabajo, declaraciones, ajustes } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      await exigirAlcanceDeDeclaracion(this.dependencias, operador);
      const declaracion = await declaraciones.buscar(datos.declaracionId);
      if (!declaracion) throw new RecursoNoEncontrado('La declaración');
      const personas = await ajustes.deLaDeclaracion(declaracion.id);
      const completo = declaracion.ajusteEstimadoCentavos !== null;
      return proyectarCuotaMinima(personas, { vista: datos.vista, completo, parcial: false });
    });
  }
}
