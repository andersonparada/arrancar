import { and, eq } from 'drizzle-orm';
import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import type { Reloj } from '../../core/compartido/aplicacion/reloj.js';
import { transaccionEnCurso } from '../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import '../../core/contratos/parcelas.contratos.js';
import type { ContratoDeRenta } from '../../core/contratos/parcelas.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import type { ConsultasCiclos } from '../aplicacion/puertos/repositorio-ciclos.js';
import type {
  AvisosDeRentaDelCiclo,
  ContratosDeRenta,
  CosechadoParaRenta,
} from '../aplicacion/puertos/renta-en-especie.js';
import {
  avisosDeRentaEnDivisiones,
  avisosDeRentaEnEspecie,
  type AvisoDeRentaEnEspecie,
} from '../dominio/aviso-de-renta-en-especie.js';
import { asignaciones } from './persistencia/asignaciones.tablas.js';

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
      ciclos: ConsultasCiclos;
      contratos: ContratosDeRenta;
      cosechado: CosechadoParaRenta;
      reloj: Reloj;
    },
  ) {}

  async deCiclo(operador: Operador, cicloId: string): Promise<AvisoDeRentaEnEspecie[]> {
    const { ciclos, contratos, reloj } = this.dependencias;
    const ciclo = await ciclos.obtener(cicloId);
    if (ciclo.estado === 'cerrado' || ciclo.estado === 'anulado') return [];
    const fecha = await reloj.hoy(operador);
    const pedido = { parcelaIds: ciclo.parcelas.map(({ parcelaId }) => parcelaId), fecha };
    const enEspecie = await contratos.enEspecieDeParcelas(operador, pedido);
    const conRenta = await this.contratosConRenta(cicloId);
    return [
      ...avisosDeRentaEnEspecie(await this.queCorresponden(enEspecie, cicloId), conRenta),
      ...avisosDeRentaEnDivisiones(await contratos.deDivisiones(operador, pedido), conRenta),
    ];
  }

  /** La renta en porcentaje solo se debe cuando hay cosecha vigente registrada (aunque su costo sea cero): antes no hay de qué sacar el porcentaje. */
  private async queCorresponden(contratos: ContratoDeRenta[], cicloId: string): Promise<ContratoDeRenta[]> {
    const esPorcentaje = (contrato: ContratoDeRenta) => contrato.formaDeRenta === 'especie_porcentaje';
    if (!contratos.some(esPorcentaje) || (await this.dependencias.cosechado.hayCosechas(cicloId))) return contratos;
    return contratos.filter((contrato) => !esPorcentaje(contrato));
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
