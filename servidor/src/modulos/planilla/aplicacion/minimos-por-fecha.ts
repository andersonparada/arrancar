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
    const con = async (novedades: readonly NovedadDeCalculo[]) => {
      const completas: NovedadDeCalculo[] = [];
      for (const novedad of novedades) {
        const { actividad } = tramoDeLaFecha(persona.tramos, novedad.fecha)?.condicion ?? {};
        const pedido = { actividad, departamento: persona.departamentoCodigo, fecha: novedad.fecha };
        completas.push({ ...novedad, minimoDiario: (await this.de(pedido))?.diario ?? null });
      }
      return completas;
    };
    return {
      novedades: await con(persona.novedades),
      novedadesPrevias: await con(persona.novedadesPrevias),
      yaTomadas: await con(persona.novedadesYaTomadas),
    };
  }
}
