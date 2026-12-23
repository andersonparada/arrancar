import { aCentavos, deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { Entidad } from '../../../core/compartido/dominio/entidad.js';
import { Identificador } from '../../../core/compartido/dominio/identificador.js';
import type { PropiedadesDeCuadrilla } from './datos-de-cuadrilla.js';
import type { DatosEscritosDeJornada, PropiedadesDeJornada } from './datos-de-jornada.js';
import { JornadaAnulada, JornadaDeContratista, JornadaInvalida } from './errores-de-jornada.js';
import { cantidadesDeLaJornada } from './reglas-de-jornada.js';

export type JornadaId = Identificador<'JornadaDeCuadrilla'>;

/** Anotada a mano, sin repartir y vigente. */
const RECIEN_ANOTADA = {
  origen: 'manual',
  documentoDeOrigenId: null,
  repartidaEn: null,
  repartidaPor: null,
  estado: 'vigente',
  anuladaEn: null,
  anuladaPor: null,
  motivoDeAnulacion: null,
} as const;

/** Lo que una cuadrilla hizo un día en un lugar. No se edita: se corrige con otra. */
export class JornadaDeCuadrilla extends Entidad<JornadaId> {
  private constructor(private propiedades: PropiedadesDeJornada) {
    super(propiedades.id);
  }

  /**
   * Copia de la cuadrilla la clase, el grupo, la unidad, el concepto y lo pactado: cambiarla después no mueve lo ya
   * trabajado. @throws JornadaInvalida
   */
  static anotar(cuadrilla: Readonly<PropiedadesDeCuadrilla>, datos: DatosEscritosDeJornada): JornadaDeCuadrilla {
    const cantidades = cantidadesDeLaJornada(cuadrilla, datos);
    const conUnidades = cantidades.unidades !== null;
    return new JornadaDeCuadrilla({
      ...cantidades,
      id: Identificador.nuevo(),
      empresaId: cuadrilla.empresaId,
      cuadrillaId: cuadrilla.id.valor,
      clase: cuadrilla.clase,
      localidadId: datos.localidadId,
      grupoDePagoId: cuadrilla.grupoDePagoId,
      fecha: datos.fecha,
      unidad: conUnidades ? cuadrilla.unidad : null,
      conceptoDeUnidadesId: conUnidades ? cuadrilla.conceptoDeUnidadesId : null,
      tarifaDiaria: cuadrilla.tarifaDiaria,
      tarifaPorUnidad: cuadrilla.tarifaPorUnidad,
      ...RECIEN_ANOTADA,
    });
  }

  static reconstruir(propiedades: PropiedadesDeJornada): JornadaDeCuadrilla {
    return new JornadaDeCuadrilla(propiedades);
  }

  /** @throws JornadaAnulada */
  exigirVigente(): void {
    if (this.propiedades.estado === 'anulada') throw new JornadaAnulada();
  }

  /** @throws JornadaAnulada, JornadaDeContratista */
  exigirRepartible(): void {
    this.exigirVigente();
    if (this.propiedades.clase === 'contratista') throw new JornadaDeContratista();
  }

  /** La corrección hereda lo pactado de la anterior, no lo que diga hoy la cuadrilla. */
  heredarTarifasDe({ tarifaDiaria, tarifaPorUnidad }: Readonly<PropiedadesDeJornada>): void {
    this.propiedades = { ...this.propiedades, tarifaDiaria, tarifaPorUnidad };
  }

  cambiarTarifas(tarifas: Pick<PropiedadesDeJornada, 'tarifaDiaria' | 'tarifaPorUnidad'>): void {
    this.exigirVigente();
    this.propiedades = { ...this.propiedades, ...tarifas };
  }

  /** @throws JornadaAnulada, JornadaInvalida si falta el motivo. */
  anular({ usuarioId, en, motivo }: { usuarioId: string; en: Date; motivo: string }): void {
    this.exigirVigente();
    const limpio = motivo.trim();
    if (limpio.length < 1 || limpio.length > 300) {
      throw new JornadaInvalida('Escriba el motivo (hasta 300 letras).', 'motivo');
    }
    this.propiedades = {
      ...this.propiedades,
      estado: 'anulada',
      anuladaEn: en.toISOString(),
      anuladaPor: usuarioId,
      motivoDeAnulacion: limpio,
    };
  }

  marcarRepartida(usuarioId: string, en: Date): void {
    this.exigirRepartible();
    this.propiedades = { ...this.propiedades, repartidaEn: en.toISOString(), repartidaPor: usuarioId };
  }

  /** Jornales y unidades en centésimas, para comparar con lo repartido. */
  enCentesimas(): { jornales: number; unidades: number } {
    const { jornales, unidades } = this.propiedades;
    return { jornales: aCentavos(jornales), unidades: aCentavos(unidades ?? deCentavos(0)) };
  }

  instantanea(): Readonly<PropiedadesDeJornada> {
    return { ...this.propiedades };
  }
}
