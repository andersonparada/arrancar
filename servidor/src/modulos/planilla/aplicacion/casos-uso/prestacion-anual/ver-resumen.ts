import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { exigirPeriodoDeBono14, fechaDePagoDelBono14 } from '../../../dominio/bono-14.js';
import { finDelPeriodoDeLaPrestacion } from '../../../dominio/calculo/finiquito/fechas.js';
import { esAvisoDeDatosIncompletos } from '../../../dominio/calculo/prestacion-anual/avisos-de-la-prestacion.js';
import { PlanillaFueraDeAlcance } from '../../../dominio/errores-de-planilla.js';
import { porQueNoSePaga } from '../../calculador-de-prestacion-anual.js';
import { avisosParaQuienVeNovedades } from '../../dto/avisos-de-novedades.js';
import type { VistaDeMontos } from '../../dto/planilla.dto.js';
import { cuentaDelComputo } from '../../prestacion-anual/cuenta-de-la-prestacion.js';
import type {
  GrupoDelResumenDto,
  PersonaDelResumenDto,
  ResumenDeLaPrestacionDto,
} from '../../dto/prestacion-anual.dto.js';
import type { CalculoDeLasPersonas, PersonaDePrestacion } from '../../prestacion-anual/calculo-de-las-personas.js';
import type { ConsultasDePrestacionAnual } from '../../prestacion-anual/puertos.js';
import type { LectorDeHistorialDeFiniquito, PoliticasDeFiniquito } from '../../puertos/puertos-de-finiquito.js';
import type { PlanillaParaLeer } from '../../puertos/puertos-de-calculo.js';
import type { PoliticasContables } from '../../puertos/puertos-de-provisiones.js';

export interface DependenciasDelResumen {
  unidadDeTrabajo: UnidadDeTrabajo;
  reloj: Reloj;
  consultas: ConsultasDePrestacionAnual;
  calculo: Pick<CalculoDeLasPersonas, 'de'>;
  nombres: Pick<LectorDeHistorialDeFiniquito, 'nombres'>;
  politicas: PoliticasDeFiniquito;
  politicasContables: Pick<PoliticasContables, 'leer'>;
}

/** La planilla que todavía no existe, para leer con la misma cuenta. */
const SIN_PLANILLA = '00000000-0000-0000-0000-000000000000';

const textoDeFuera = (finiquitoHabilitado: boolean): string =>
  finiquitoHabilitado
    ? 'Terminó antes del cierre: su Bono 14 se paga en el finiquito'
    : 'Liquidada fuera de Arrancar: confirme que se le pagó';

interface Vista {
  verMontos: boolean;
  verNovedades: boolean;
  provisiones: boolean;
}

const vistaDeLasCifras = ({ verMontos, verNovedades }: VistaDeMontos, provisiones: boolean): Vista => ({
  verMontos,
  verNovedades: verNovedades === true,
  provisiones,
});

const ESTADO_DE = { prestacion_ya_pagada: 'ya_pagada', sin_datos_para_calcular: 'sin_datos' } as const;

function montosDe({ computo }: PersonaDePrestacion, vista: { verMontos: boolean; provisiones: boolean }) {
  if (computo === null || !vista.verMontos) {
    return { calculado: null, yaPagado: null, aPagar: null, provisionado: null, diferencia: null };
  }
  const { calculado, yaPagado, monto, provisionado } = computo;
  return {
    calculado: deCentavos(calculado),
    yaPagado: deCentavos(yaPagado),
    aPagar: deCentavos(monto),
    provisionado: vista.provisiones ? deCentavos(provisionado) : null,
    diferencia: vista.provisiones ? deCentavos(calculado - yaPagado - provisionado) : null,
  };
}

function personaDelResumen(
  persona: PersonaDePrestacion,
  datos: { nombres: Map<string, string>; vista: Vista },
): PersonaDelResumenDto {
  const codigo = porQueNoSePaga(persona) as keyof typeof ESTADO_DE | null;
  const { trabajadorId } = persona.relacion;
  return {
    trabajadorId,
    nombre: datos.nombres.get(trabajadorId) ?? 'una persona',
    estado: codigo === null ? 'por_pagar' : ESTADO_DE[codigo],
    avisos: avisosParaQuienVeNovedades(persona.avisos, datos.vista),
    porCorregir: codigo === null && persona.avisos.some(esAvisoDeDatosIncompletos),
    cuenta: cuentaDelComputo(persona.computo, datos.vista),
    ...montosDe(persona, datos.vista),
  };
}

/** Lo que del período le toca a cada persona, por grupo, antes de preparar las planillas (PL-20c). */
export class VerResumenDeBono14 {
  constructor(private readonly dependencias: DependenciasDelResumen) {}

  /** @throws PeriodoDeBono14Invalido */
  ejecutar(operador: Operador, periodo: string, vista: VistaDeMontos): Promise<ResumenDeLaPrestacionDto> {
    exigirPeriodoDeBono14(periodo);
    const { unidadDeTrabajo, reloj, politicasContables } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const hoy = await reloj.hoy(operador);
      const hasta = finDelPeriodoDeLaPrestacion(periodo);
      const fechaDePago = fechaDePagoDelBono14(periodo, hoy);
      const { registrarProvisiones } = await politicasContables.leer(operador);
      const paraLeer = { periodo, fechaDePago, hoy };
      const vistaDeCifras = vistaDeLasCifras(vista, registrarProvisiones);
      return {
        prestacion: 'bono_14',
        periodo,
        hasta,
        fechaDePagoPropuesta: fechaDePago,
        estimado: hoy < hasta,
        registraProvisiones: registrarProvisiones,
        grupos: await this.grupos(operador, { ...paraLeer, vista: vistaDeCifras }),
        fuera: await this.fuera(operador, { desde: periodo, hasta: hoy < hasta ? hoy : hasta }),
      };
    });
  }

  private async grupos(
    operador: Operador,
    datos: {
      periodo: string;
      fechaDePago: string;
      hoy: string;
      vista: Vista;
    },
  ): Promise<GrupoDelResumenDto[]> {
    const { consultas } = this.dependencias;
    const planillas = await consultas.planillas('bono_14', datos.periodo);
    const resultado: GrupoDelResumenDto[] = [];
    for (const { id, nombre } of await consultas.grupos()) {
      const suyas = planillas.filter(({ grupoDePagoId }) => grupoDePagoId === id);
      const provisionAl = [datos.fechaDePago, ...suyas.map((planilla) => planilla.fechaDePago)].sort().at(-1)!;
      const leido = await this.grupo(operador, { ...datos, grupoDePagoId: id, provisionAl });
      if (leido.fueraDeAlcance || leido.personas.length > 0 || suyas.length > 0) {
        resultado.push({ grupoDePagoId: id, nombre, planillas: suyas, ...leido });
      }
    }
    return resultado;
  }

  private async grupo(
    operador: Operador,
    datos: {
      grupoDePagoId: string;
      periodo: string;
      fechaDePago: string;
      hoy: string;
      provisionAl: string;
      vista: Vista;
    },
  ): Promise<Pick<GrupoDelResumenDto, 'personas' | 'fueraDeAlcance'>> {
    const { calculo, nombres } = this.dependencias;
    try {
      const { personas } = await calculo.de(operador, planillaPorLeer(datos));
      const deLasPersonas = await nombres.nombres(personas.map(({ relacion }) => relacion.trabajadorId));
      const contexto = { nombres: deLasPersonas, vista: datos.vista };
      return { fueraDeAlcance: false, personas: personas.map((persona) => personaDelResumen(persona, contexto)) };
    } catch (error) {
      if (error instanceof PlanillaFueraDeAlcance) return { fueraDeAlcance: true, personas: [] };
      throw error;
    }
  }

  private async fuera(operador: Operador, { desde, hasta }: { desde: string; hasta: string }) {
    const { consultas, nombres, politicas } = this.dependencias;
    const lista = await consultas.terminadasSinFiniquito(desde, hasta);
    const deLasPersonas = await nombres.nombres(lista.map(({ trabajadorId }) => trabajadorId));
    const detalle = textoDeFuera((await politicas.leer(operador)).habilitado);
    return lista.map(({ trabajadorId }) => ({
      trabajadorId,
      nombre: deLasPersonas.get(trabajadorId) ?? 'una persona',
      motivo: 'terminada_sin_finiquito' as const,
      detalle,
    }));
  }
}

const planillaPorLeer = (datos: {
  grupoDePagoId: string;
  periodo: string;
  fechaDePago: string;
  hoy: string;
  provisionAl: string;
}): PlanillaParaLeer => ({
  planillaId: SIN_PLANILLA,
  grupoDePagoId: datos.grupoDePagoId,
  tipo: 'bono_14',
  periodoDePrestacion: datos.periodo,
  desde: datos.fechaDePago,
  hasta: datos.fechaDePago,
  corte: datos.hoy,
  provisionAl: datos.provisionAl,
});
