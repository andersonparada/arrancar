import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { calcularRecibo } from '../dominio/calculo/motor.js';
import type { ReciboCalculado } from '../dominio/calculo/salida.js';
import { PlanillaFueraDeAlcance, PlanillaSinRecibos } from '../dominio/errores-de-planilla.js';
import type { PropiedadesDePlanilla } from '../dominio/planilla.js';
import { avisosDeLaFicha } from '../dominio/totales-de-planilla.js';
import type { ArmadorDeEntradas, PlanillaParaArmar } from './armador-de-entradas.js';
import type {
  LectorDeConceptosDeCalculo,
  LectorDePersonasDeCalculo,
  PersonaParaCalcular,
  PlanillaParaLeer,
  PoliticasDeLaPlanilla,
} from './puertos/puertos-de-calculo.js';
import { grupoExistente } from './casos-uso/planillas/dependencias-de-planillas.js';
import type { RepositorioGruposDePago } from './puertos/repositorio-grupos-de-pago.js';

/** Alguien sin recibo (un jornalero que no devengó nada) y por qué (§21.4, CT art. 88). */
export interface PersonaSinRecibo {
  trabajadorId: string;
  codigo: string;
}

/** Los recibos que salieron del motor y las personas que quedaron sin recibo. */
export interface Calculados {
  recibos: { persona: PersonaParaCalcular; recibo: ReciboCalculado }[];
  sinRecibo: PersonaSinRecibo[];
}

export interface DependenciasDelCalculador {
  grupos: RepositorioGruposDePago;
  conceptos: LectorDeConceptosDeCalculo;
  personas: LectorDePersonasDeCalculo;
  armador: ArmadorDeEntradas;
  politicas: PoliticasDeLaPlanilla;
}

/** La planilla como la lee el cálculo: su grupo, su período y su tipo. */
export function planillaParaLeerDe(propiedades: Readonly<PropiedadesDePlanilla>): PlanillaParaLeer {
  const { id, grupoDePagoId, tipo, desde, hasta } = propiedades;
  return {
    planillaId: id.valor,
    grupoDePagoId,
    tipo: tipo === 'complementaria' ? 'complementaria' : 'ordinaria',
    desde,
    hasta,
  };
}

/** Lee lo que la planilla necesita, arma la entrada de cada persona y corre el motor de cálculo. */
export class CalculadorDeLaPlanilla {
  constructor(private readonly dependencias: DependenciasDelCalculador) {}

  /**
   * @throws PlanillaSinRecibos si no hay a quién calcularle.
   * @throws ParametroSinVigencia si falta una cifra de la ley para la fecha de devengo.
   */
  async calcular(operador: Operador, propiedades: Readonly<PropiedadesDePlanilla>): Promise<Calculados> {
    const { grupos, conceptos, personas, armador, politicas } = this.dependencias;
    const paraLeer = planillaParaLeerDe(propiedades);
    const grupo = (await grupoExistente(grupos, propiedades.grupoDePagoId)).instantanea();
    const catalogo = await conceptos.todos();
    const lista = await personas.leer(paraLeer, catalogo);
    if (lista.length !== (await personas.contarTodas(paraLeer))) throw new PlanillaFueraDeAlcance();
    if (lista.length === 0) throw new PlanillaSinRecibos();
    const politica = await politicas.paraCalcular(operador);
    const paraArmar: PlanillaParaArmar = {
      ...paraLeer,
      fechaDeDevengo: propiedades.fechaDeDevengo,
      periodicidad: grupo.periodicidad,
      fechaAncla: grupo.fechaAncla,
    };
    const entradas = await armador.armar(paraArmar, { personas: lista, conceptos: catalogo, ...politica });
    const resultado = this.correrElMotor(
      lista,
      entradas.map((entrada) => calcularRecibo(entrada)),
      grupo.periodicidad,
    );
    if (resultado.recibos.length === 0) throw new PlanillaSinRecibos();
    return resultado;
  }

  private correrElMotor(
    personas: readonly PersonaParaCalcular[],
    resultados: ReturnType<typeof calcularRecibo>[],
    periodicidad: PlanillaParaArmar['periodicidad'],
  ): Calculados {
    const calculados: Calculados = { recibos: [], sinRecibo: [] };
    personas.forEach((persona, i) => {
      const calculo = resultados[i];
      if (calculo === undefined) return;
      if (!calculo.hayRecibo) {
        calculados.sinRecibo.push({ trabajadorId: persona.trabajadorId, codigo: calculo.aviso.codigo });
        return;
      }
      const avisos = [...calculo.recibo.avisos, ...avisosDeLaFicha(persona, periodicidad)];
      calculados.recibos.push({ persona, recibo: { ...calculo.recibo, avisos } });
    });
    return calculados;
  }
}
