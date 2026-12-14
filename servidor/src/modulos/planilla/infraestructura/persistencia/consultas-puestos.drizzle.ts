import { asc, eq, getTableColumns } from 'drizzle-orm';
import { RecursoNoEncontrado } from '../../../core/compartido/aplicacion/errores.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import { departamentos } from '../../../empresas/infraestructura/persistencia/departamentos.tablas.js';
import type { ConceptoDePuestoDto, PuestoDto } from '../../aplicacion/dto/puesto.dto.js';
import type { ConsultasPuestos } from '../../aplicacion/puertos/consultas-puestos.js';
import { conceptosDePuesto } from './conceptos-de-puesto.tablas.js';
import { conceptos } from './conceptos.tablas.js';
import { mapeadorDePuesto } from './puesto.mapeador.js';
import { puestos } from './puestos.tablas.js';

const columnas = { ...getTableColumns(puestos), departamentoNombre: departamentos.nombre };

/** Lee los puestos con todos sus montos: quien entrega el resultado al usuario decide cuáles ve. */
export class ConsultasPuestosDrizzle implements ConsultasPuestos {
  async listar(): Promise<PuestoDto[]> {
    const filas = await this.consulta().orderBy(asc(puestos.nombre));
    const porPuesto = await this.conceptosPorPuesto();
    return filas.map((fila) => mapeadorDePuesto.aDto(fila, porPuesto.get(fila.id) ?? []));
  }

  async obtener(puestoId: string): Promise<PuestoDto> {
    const [fila] = await this.consulta().where(eq(puestos.id, puestoId));
    if (!fila) throw new RecursoNoEncontrado('El puesto');
    const porPuesto = await this.conceptosPorPuesto(puestoId);
    return mapeadorDePuesto.aDto(fila, porPuesto.get(puestoId) ?? []);
  }

  async departamentoEstaActivo(departamentoId: string): Promise<boolean> {
    const [fila] = await transaccionEnCurso()
      .select({ activo: departamentos.activo })
      .from(departamentos)
      .where(eq(departamentos.id, departamentoId));
    if (!fila) throw new RecursoNoEncontrado('El departamento');
    return fila.activo;
  }

  private consulta() {
    return transaccionEnCurso()
      .select(columnas)
      .from(puestos)
      .leftJoin(departamentos, eq(puestos.departamentoId, departamentos.id));
  }

  /** Los conceptos de cada puesto (o de uno), con el nombre del concepto, en el orden del recibo. */
  private async conceptosPorPuesto(puestoId?: string): Promise<Map<string, ConceptoDePuestoDto[]>> {
    const consulta = transaccionEnCurso()
      .select({
        puestoId: conceptosDePuesto.puestoId,
        conceptoId: conceptosDePuesto.conceptoId,
        valor: conceptosDePuesto.valor,
        cantidad: conceptosDePuesto.cantidad,
        codigo: conceptos.codigo,
        nombre: conceptos.nombre,
        formaDeCalculo: conceptos.formaDeCalculo,
      })
      .from(conceptosDePuesto)
      .innerJoin(conceptos, eq(conceptosDePuesto.conceptoId, conceptos.id))
      .orderBy(asc(conceptos.ordenEnRecibo), asc(conceptos.nombre));
    const filas = await (puestoId ? consulta.where(eq(conceptosDePuesto.puestoId, puestoId)) : consulta);
    const porPuesto = new Map<string, ConceptoDePuestoDto[]>();
    for (const { puestoId: id, ...concepto } of filas) porPuesto.set(id, [...(porPuesto.get(id) ?? []), concepto]);
    return porPuesto;
  }
}
