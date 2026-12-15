import { and, eq, sql } from 'drizzle-orm';
import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import type { Reloj } from '../../core/compartido/aplicacion/reloj.js';
import { transaccionEnCurso } from '../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import '../../core/contratos/parcelas.contratos.js';
import type { ContratoDeRenta } from '../../core/contratos/parcelas.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import type { ConsultasCiclos } from '../aplicacion/puertos/repositorio-ciclos.js';
import type { AvisosDeRentaDelCiclo, ContratosDeRenta } from '../aplicacion/puertos/renta-en-especie.js';
import { avisosDeRentaEnEspecie, type AvisoDeRentaEnEspecie } from '../dominio/aviso-de-renta-en-especie.js';
import { asignaciones } from './persistencia/asignaciones.tablas.js';
import { costosDelCiclo } from './persistencia/costos-del-ciclo.tablas.js';

/** Le pregunta a Parcelas por el mediador por los contratos; corre en la transacción de quien pregunta. */
export class ContratosDeRentaEnMediador implements ContratosDeRenta {
  obtener(operador: Operador, contratoId: string): Promise<ContratoDeRenta> {
    return mediador.enviar(operador, 'parcelas.obtener_contrato_de_renta', { contratoId });
  }

  enEspecieDeParcelas(
    operador: Operador,
    entrada: { parcelaIds: string[]; fecha: string },
  ): Promise<ContratoDeRenta[]> {
    return mediador.enviar(operador, 'parcelas.contratos_en_especie_de_parcelas', entrada);
  }
}

/**
 * El aviso de R-11 de los costos de un ciclo abierto: un contrato recibido con renta en especie sobre alguna de sus
 * parcelas, vigente hoy, que todavía no tiene renta devengada vigente en el ciclo.
 */
export class AvisosDeRentaDelCicloEnMediador implements AvisosDeRentaDelCiclo {
  constructor(private readonly dependencias: { ciclos: ConsultasCiclos; contratos: ContratosDeRenta; reloj: Reloj }) {}

  async deCiclo(operador: Operador, cicloId: string): Promise<AvisoDeRentaEnEspecie[]> {
    const { ciclos, contratos, reloj } = this.dependencias;
    const ciclo = await ciclos.obtener(cicloId);
    if (ciclo.estado === 'cerrado' || ciclo.estado === 'anulado') return [];
    const fecha = await reloj.hoy(operador);
    const enEspecie = await contratos.enEspecieDeParcelas(operador, {
      parcelaIds: ciclo.parcelas.map(({ parcelaId }) => parcelaId),
      fecha,
    });
    const conRenta = await this.contratosConRenta(cicloId);
    return avisosDeRentaEnEspecie(await this.queCorresponden(enEspecie, cicloId), conRenta);
  }

  /** La renta en porcentaje solo se debe cuando hay cosecha registrada: antes no hay de qué sacar el porcentaje. */
  private async queCorresponden(contratos: ContratoDeRenta[], cicloId: string): Promise<ContratoDeRenta[]> {
    const esPorcentaje = (contrato: ContratoDeRenta) => contrato.formaDeRenta === 'especie_porcentaje';
    if (!contratos.some(esPorcentaje) || (await this.hayCosecha(cicloId))) return contratos;
    return contratos.filter((contrato) => !esPorcentaje(contrato));
  }

  private async hayCosecha(cicloId: string): Promise<boolean> {
    const [fila] = await transaccionEnCurso()
      .select({ saldo: sql<number>`coalesce(sum(case when ${costosDelCiclo.esReversa} then -1 else 1 end), 0)::int` })
      .from(costosDelCiclo)
      .where(and(eq(costosDelCiclo.cicloId, cicloId), eq(costosDelCiclo.origen, 'cosecha')));
    return (fila?.saldo ?? 0) > 0;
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
