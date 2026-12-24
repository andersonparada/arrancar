import { and, eq } from 'drizzle-orm';
import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import type { Reloj } from '../../core/compartido/aplicacion/reloj.js';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { transaccionEnCurso } from '../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import '../../core/contratos/parcelas.contratos.js';
import type { ContratoDeRenta } from '../../core/contratos/parcelas.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import type { RepositorioCiclos } from '../aplicacion/puertos/repositorio-ciclos.js';
import type {
  AvisosDeRentaDelCiclo,
  ConfiguracionDeRenta,
  ContratosDeRenta,
  CosechadoParaRenta,
} from '../aplicacion/puertos/renta-en-especie.js';
import {
  avisosDeRentaEnDivisiones,
  avisosDeRentaEnEspecie,
  type AvisoDeRentaEnEspecie,
} from '../dominio/aviso-de-renta-en-especie.js';
import type { Ciclo } from '../dominio/ciclo.js';
import { cosechadoDelContrato } from '../dominio/cosechas-por-contrato.js';
import { cosechadoPorArticulo, cosechasQueCuentan } from '../dominio/lo-cosechado.js';
import { cantidadEnDiezmilesimas } from '../dominio/renta-en-especie.js';
import { asignaciones } from './persistencia/asignaciones.tablas.js';

const esPorcentaje = (contrato: ContratoDeRenta): boolean => contrato.formaDeRenta === 'especie_porcentaje';

/** Le pregunta a Parcelas por el mediador por los contratos; corre en la transacción de quien pregunta. */
export class ContratosDeRentaEnMediador implements ContratosDeRenta {
  obtener(operador: Operador, contratoId: string, parcelaIds?: string[]): Promise<ContratoDeRenta> {
    return mediador.enviar(operador, 'parcelas.obtener_contrato_de_renta', { contratoId, parcelaIds });
  }

  deDivisiones(operador: Operador, entrada: { parcelaIds: string[]; fecha: string }) {
    return mediador.enviar(operador, 'parcelas.contratos_de_divisiones', entrada);
  }

  enEspecieDeParcelas(
    operador: Operador,
    entrada: { parcelaIds: string[]; fecha: string; hasta?: string },
  ): Promise<ContratoDeRenta[]> {
    return mediador.enviar(operador, 'parcelas.contratos_en_especie_de_parcelas', entrada);
  }
}

/**
 * El aviso de R-11 de los costos de un ciclo abierto: un contrato recibido con renta en especie sobre alguna de sus
 * parcelas, vigente hoy, que todavía no tiene renta devengada vigente en el ciclo.
 */
export class AvisosDeRentaDelCicloEnMediador implements AvisosDeRentaDelCiclo {
  constructor(
    private readonly dependencias: {
      ciclos: RepositorioCiclos;
      contratos: ContratosDeRenta;
      cosechado: CosechadoParaRenta;
      politica: ConfiguracionDeRenta;
      reloj: Reloj;
    },
  ) {}

  async deCiclo(operador: Operador, cicloId: string): Promise<AvisoDeRentaEnEspecie[]> {
    const { ciclos, contratos, reloj } = this.dependencias;
    const ciclo = await ciclos.buscar(Identificador.desde(cicloId));
    if (!ciclo || ciclo.estaCerrado() || ciclo.instantanea().estado === 'anulado') return [];
    const fecha = await reloj.hoy(operador);
    const pedido = { parcelaIds: ciclo.instantanea().parcelas.map(({ parcelaId }) => parcelaId), fecha };
    const enEspecie = await contratos.enEspecieDeParcelas(operador, pedido);
    const conRenta = await this.contratosConRenta(cicloId);
    const porAvisar = enEspecie.filter((contrato) => !conRenta.has(contrato.contratoId));
    return [
      ...avisosDeRentaEnEspecie(await this.queCorresponden(operador, { ciclo, porAvisar }), conRenta),
      ...avisosDeRentaEnDivisiones(await contratos.deDivisiones(operador, pedido), conRenta),
    ];
  }

  /**
   * La renta en porcentaje solo se debe si hubo alguna cosecha que cuente para ese contrato: antes no hay de qué
   * sacarla. No elige producto: cuenta cualquiera menos los subproductos, salvo que sea el artículo del contrato.
   */
  private async queCorresponden(
    operador: Operador,
    entrada: { ciclo: Ciclo; porAvisar: ContratoDeRenta[] },
  ): Promise<ContratoDeRenta[]> {
    const { ciclo, porAvisar } = entrada;
    if (!porAvisar.some(esPorcentaje)) return porAvisar;
    const cosechado = cosechadoPorArticulo(await this.dependencias.cosechado.delCiclo(ciclo.id.valor));
    const politica = await this.dependencias.politica.politica(operador);
    const base = ciclo.baseDeLaCosecha ?? politica.baseDeLaCosecha;
    const { parcelas } = ciclo.instantanea();
    return porAvisar.filter((contrato) => {
      if (!esPorcentaje(contrato)) return true;
      const cosechas = cosechasQueCuentan(cosechado, contrato.articuloId);
      const { total } = cosechadoDelContrato(contrato, { cosechas, parcelas, base });
      return total !== null && cantidadEnDiezmilesimas(total) > 0n;
    });
  }

  private async contratosConRenta(cicloId: string): Promise<Set<string>> {
    const filas = await transaccionEnCurso()
      .select({ contratoId: asignaciones.contratoId })
      .from(asignaciones)
      .where(
        and(
          eq(asignaciones.cicloId, cicloId),
          eq(asignaciones.origen, 'renta_en_especie'),
          eq(asignaciones.estado, 'vigente'),
        ),
      );
    return new Set(filas.flatMap(({ contratoId }) => (contratoId ? [contratoId] : [])));
  }
}
