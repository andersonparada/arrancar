import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { TrabajadorSinCondicionEnLaFecha } from '../dominio/errores-de-novedad.js';
import { diarioDelGoce, type DiarioDelGoce } from '../dominio/vacaciones/diario-del-goce.js';
import { leerCifrasDeFiniquito } from './armador-de-finiquito.js';
import {
  cierreDeLaVentana,
  condicionDelGoce,
  entradaDelGoce,
  type DatosParaLaEntradaDelGoce,
} from './entrada-del-goce.js';
import type { LectorDeCifras } from './lector-de-cifras.js';
import { pisosPorFecha } from './pago-del-goce.js';
import type { LectorDeDepartamentosDeLocalidades } from './puertos/puertos-de-descuentos-del-finiquito.js';
import type { LectorDeHistorialDeFiniquito, PoliticasDeFiniquito } from './puertos/puertos-de-finiquito.js';
import type { CondicionDeLaFecha, ConsultasDeNovedades } from './puertos/puertos-de-novedades.js';
import type { LectorDeRelacionDeLaPersona } from './puertos/puertos-de-pagos-de-prestacion.js';
import type { PoliticasDeGoce } from './puertos/puertos-de-vacaciones.js';

export interface DependenciasDelValoradorDelGoce {
  consultas: Pick<ConsultasDeNovedades, 'condicionDeLaFecha'>;
  relaciones: LectorDeRelacionDeLaPersona;
  historial: Pick<LectorDeHistorialDeFiniquito, 'historial'>;
  politicas: PoliticasDeFiniquito;
  politicasDeGoce: PoliticasDeGoce;
  cifras: Pick<LectorDeCifras, 'parametro' | 'salarioMinimo' | 'circunscripcionDe'>;
  departamentos: LectorDeDepartamentosDeLocalidades;
}

/** De qué goce se trata. */
export interface GoceAValorar {
  trabajadorId: string;
  primerDia: string;
}

/** La historia no depende de ninguna planilla: se lee toda. */
const SIN_PLANILLA = '00000000-0000-0000-0000-000000000000';
const SIN_HISTORIAL = { recibos: [], pagos: [], goces: [], provisiones: [] };

/** El salario diario de un goce (CT art. 134): lo mismo para calcularlo, pagarlo y completar la semana mixta. */
export class ValoradorDelGoce {
  constructor(private readonly dependencias: DependenciasDelValoradorDelGoce) {}

  /** @throws TrabajadorSinCondicionEnLaFecha si ese día no trabaja en la empresa o el usuario no la ve. */
  async condicion({ trabajadorId, primerDia }: GoceAValorar): Promise<CondicionDeLaFecha> {
    const condicion = await this.dependencias.consultas.condicionDeLaFecha(trabajadorId, primerDia);
    if (!condicion) throw new TrabajadorSinCondicionEnLaFecha();
    return condicion;
  }

  /** La relación, la historia y las cifras con que se mide el goce. @throws TrabajadorSinCondicionEnLaFecha */
  async datos(operador: Operador, { trabajadorId, primerDia }: GoceAValorar): Promise<DatosParaLaEntradaDelGoce> {
    const { relaciones, historial, politicas, cifras } = this.dependencias;
    const buscada = { trabajadorId, desde: primerDia, hasta: primerDia, fechaDelPago: primerDia };
    const relacion = await relaciones.queCubre(buscada);
    if (!relacion) throw new TrabajadorSinCondicionEnLaFecha();
    const leido = (await historial.historial(SIN_PLANILLA, [trabajadorId])).get(trabajadorId);
    return {
      relacion,
      primerDia,
      historial: leido ?? SIN_HISTORIAL,
      politica: await politicas.leer(operador),
      cifras: await leerCifrasDeFiniquito(cifras, primerDia),
    };
  }

  /** El diario de cada una de las fechas, con el mínimo de esa fecha. */
  async diario(
    operador: Operador,
    pedido: { condicion: CondicionDeLaFecha; datos: DatosParaLaEntradaDelGoce; fechas: readonly string[] },
  ): Promise<DiarioDelGoce> {
    const { cifras, departamentos, politicasDeGoce } = this.dependencias;
    const { condicion, datos } = pedido;
    const codigos = await departamentos.codigos([condicion.localidadId]);
    const [primera = datos.primerDia] = pedido.fechas;
    const fechas = await pisosPorFecha(cifras, {
      fechas: pedido.fechas,
      condicion: {
        unidadDelSalario: condicionDelGoce(datos.relacion, primera)?.unidadDelSalario ?? null,
        jornada: condicion.jornada,
        horasSemanales: condicion.horasSemanales,
      },
      actividad: datos.relacion.actividad,
      departamento: codigos.get(condicion.localidadId) ?? null,
    });
    const entrada = entradaDelGoce(datos, cierreDeLaVentana(datos.relacion.antiguedadDesde, primera));
    const { diarioTrasAumento } = await politicasDeGoce.leer(operador);
    return diarioDelGoce({ entrada, fechas, conElMayor: diarioTrasAumento === 'el_mayor' });
  }
}
