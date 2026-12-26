import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { partidasDelPlan, type ContextoDeReglas, type EventoParaRegla } from '../../../dominio/hechos/plan-de-hecho.js';
import { cargarContextoDeReglas } from '../hechos/contexto-de-reglas.js';
import { LIMITE_DE_REPROCESO, type DependenciasDeHechos } from '../hechos/dependencias-de-hechos.js';
import { planearConRegla } from '../hechos/planear-con-regla.js';

const ROL_DE_LA_VARIACION = 'variacion_de_produccion_agricola';

/** Solo los eventos de estos módulos mueven la cuenta de variación. */
const MODULOS_QUE_LA_MUEVEN = ['cultivos.', 'inventarios.'];

export type DependenciasDeVariacionEnEspera = Pick<
  DependenciasDeHechos,
  'catalogo' | 'pendientes' | 'inicios' | 'calendario' | 'politicas' | 'cargaInicial'
>;

/** Si la empresa quiere el aviso (`contabilidad.cierre.avisar_variacion_en_espera`). */
export interface AvisoDeVariacionEnEspera {
  activo(operador: Operador): Promise<boolean>;
}

export interface SaldoDeVariacionEnEspera {
  /** Lo que falta por asentar en la variación, por hechos sin partida: negativo al Debe y positivo al Haber. */
  centavosHasta(operador: Operador, hasta: string): Promise<number>;
}

/**
 * Cuánto le falta a «Variación de la producción agrícola» a una fecha por los hechos en espera (`diseno-cultivos.md`,
 * CU-CT-e): arma, sin guardar, las partidas de lo que aún no tiene una y suma sus líneas de variación. No lee el mayor:
 * lo que falta puede corregir un saldo o ser un cargo definitivo (un ciclo ya cerrado).
 */
export class VariacionEnEspera implements SaldoDeVariacionEnEspera {
  constructor(
    private readonly dependencias: DependenciasDeVariacionEnEspera,
    private readonly aviso: AvisoDeVariacionEnEspera,
  ) {}

  async centavosHasta(operador: Operador, hasta: string): Promise<number> {
    if (!(await this.aviso.activo(operador))) return 0;
    const carga = await this.dependencias.cargaInicial.obtener(operador);
    const cargado = await cargarContextoDeReglas(this.dependencias, operador, carga);
    if (!cargado) return 0;
    let sinAsentar = 0;
    for await (const evento of this.eventosSinPartida()) {
      sinAsentar += this.variacionDe(evento, { contexto: cargado.contexto, hasta });
    }
    return sinAsentar === 0 ? 0 : -sinAsentar;
  }

  private async *eventosSinPartida(): AsyncGenerator<EventoParaRegla> {
    const { catalogo, pendientes } = this.dependencias;
    const nombres = catalogo.nombres.filter((nombre) => MODULOS_QUE_LA_MUEVEN.some((m) => nombre.startsWith(m)));
    let despuesDe = 0;
    while (nombres.length > 0) {
      const pagina = await pendientes.pendientes(nombres, { limite: LIMITE_DE_REPROCESO, despuesDe });
      yield* pagina;
      if (pagina.length < LIMITE_DE_REPROCESO) return;
      despuesDe = pagina.at(-1)!.numero!;
    }
  }

  /** Debe menos haber de variación que asentaría el evento; uno que ni se puede planear no suma. */
  private variacionDe(evento: EventoParaRegla, { contexto, hasta }: { contexto: ContextoDeReglas; hasta: string }) {
    const regla = this.dependencias.catalogo.de(evento.nombre)!;
    const plan = planearConRegla(regla, evento, contexto);
    if (!('tipo' in plan)) return 0;
    return partidasDelPlan(plan)
      .filter(({ fechaDelHecho }) => fechaDelHecho <= hasta)
      .flatMap(({ lineas }) => lineas)
      .filter(({ rol }) => rol === ROL_DE_LA_VARIACION)
      .reduce((suma, { debe, haber }) => suma + debe - haber, 0);
  }
}
