import { aCentavos } from '../../core/compartido/dominio/centavos.js';
import { tramoDeLaFecha } from '../dominio/calculo/contexto.js';
import type { NovedadDeCalculo } from '../dominio/calculo/entrada.js';
import { ParametroSinVigencia } from '../dominio/errores.js';
import type { ActividadDeSalarioMinimo, MinimoDeLey } from '../dominio/salario-minimo.js';
import type { LectorDeCifras } from './lector-de-cifras.js';
import type { PersonaParaCalcular } from './puertos/puertos-de-calculo.js';

type Cifras = Pick<LectorDeCifras, 'salarioMinimo' | 'circunscripcionDe'>;

/** De qué mínimo se trata: la actividad, el departamento del lugar de trabajo y la fecha. */
export interface PedidoDeMinimo {
  actividad: ActividadDeSalarioMinimo | undefined;
  departamento: string | null;
  fecha: string;
}

/** El salario mínimo de cada combinación que la planilla necesita, buscado una sola vez. */
export class MinimosPorFecha {
  private readonly encontrados = new Map<string, MinimoDeLey | null>();

  constructor(private readonly cifras: Cifras) {}

  /** En centavos; `null` si falta la actividad, el departamento o la cifra: no se adivina. */
  async de({ actividad, departamento, fecha }: PedidoDeMinimo): Promise<MinimoDeLey | null> {
    if (actividad === undefined || departamento === null) return null;
    const llave = `${actividad}|${departamento}|${fecha}`;
    if (!this.encontrados.has(llave))
      this.encontrados.set(llave, await this.buscar({ actividad, departamento, fecha }));
    return this.encontrados.get(llave) ?? null;
  }

  private async buscar({ actividad, departamento, fecha }: Required<PedidoDeMinimo> & { departamento: string }) {
    const circunscripcion = await this.cifras.circunscripcionDe(departamento, fecha);
    if (circunscripcion === null) return null;
    try {
      const salario = await this.cifras.salarioMinimo(
        actividad as ActividadDeSalarioMinimo,
        circunscripcion.circunscripcion,
        fecha,
      );
      return { diario: aCentavos(salario.diario), mensual: aCentavos(salario.mensual) };
    } catch (error) {
      if (error instanceof ParametroSinVigencia) return null;
      throw error;
    }
  }

  /** Las novedades de la persona, también las de días previos, cada una con el mínimo diario de su fecha. */
  async paraLasNovedades(persona: PersonaParaCalcular) {
    const { novedades, novedadesPrevias, novedadesYaTomadas } = persona;
    const deLaFecha = await this.mayoresPorFecha(persona, [...novedades, ...novedadesPrevias, ...novedadesYaTomadas]);
    const con = (lista: readonly NovedadDeCalculo[]) =>
      lista.map((novedad) => ({ ...novedad, minimoDiario: deLaFecha.get(novedad.fecha) ?? null }));
    return { novedades: con(novedades), novedadesPrevias: con(novedadesPrevias), yaTomadas: con(novedadesYaTomadas) };
  }

  /**
   * El mínimo de cada fecha: el de la actividad de cada labor, o el de la condición si la labor no la dice o no hay labor;
   * con varias, el mayor (PL-DIA §4.4). Sin ninguna cifra, la fecha no entra.
   */
  private async mayoresPorFecha(persona: PersonaParaCalcular, todas: NovedadDeCalculo[]) {
    const mayores = new Map<string, number>();
    for (const pedido of todas.flatMap((novedad) => pedidosDe(novedad, persona))) {
      const minimo = await this.de(pedido);
      if (minimo !== null) mayores.set(pedido.fecha, Math.max(minimo.diario, mayores.get(pedido.fecha) ?? 0));
    }
    return mayores;
  }
}

/** Un mínimo que mirar por cada labor de la novedad; sin labor, el de la condición. */
function pedidosDe(
  { fecha, actividadesDeLabor }: NovedadDeCalculo,
  { tramos, departamentoCodigo }: PersonaParaCalcular,
): PedidoDeMinimo[] {
  const deLaCondicion = tramoDeLaFecha(tramos, fecha)?.condicion.actividad;
  const labores = actividadesDeLabor?.length ? actividadesDeLabor : [null];
  return labores.map((deLaLabor) => ({
    actividad: deLaLabor ?? deLaCondicion,
    departamento: departamentoCodigo,
    fecha,
  }));
}
