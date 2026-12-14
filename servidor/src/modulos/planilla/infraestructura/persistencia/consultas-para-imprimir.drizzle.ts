import { inArray } from 'drizzle-orm';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { LineaImprimible, ReciboImprimible } from '../../aplicacion/dto/impresion.dto.js';
import type { ReciboDto } from '../../aplicacion/dto/recibo.dto.js';
import type { ConsultasParaImprimir } from '../../aplicacion/puertos/puertos-de-impresion.js';
import type { ConsultasDeRecibos } from '../../aplicacion/puertos/puertos-de-recibos.js';
import { conceptos } from './conceptos.tablas.js';
import { condiciones } from './condiciones.tablas.js';
import { trabajadores } from './trabajadores.tablas.js';

interface DatosDelConcepto {
  nombre: string;
  imprimir: boolean;
  orden: number;
}

const sinRepetir = (ids: string[]): string[] => [...new Set(ids)];

/** Lo que los recibos aún no dicen: el código del trabajador, el nombre de su puesto y el nombre de cada concepto. */
export class ConsultasParaImprimirDrizzle implements ConsultasParaImprimir {
  constructor(private readonly recibosDeLaPlanilla: Pick<ConsultasDeRecibos, 'listar'>) {}

  async recibos(planillaId: string): Promise<ReciboImprimible[]> {
    const lista = await this.recibosDeLaPlanilla.listar(planillaId);
    if (lista.length === 0) return [];
    const [codigos, puestos, datosDeConceptos] = await Promise.all([
      this.codigosDeTrabajadores(sinRepetir(lista.map((recibo) => recibo.trabajadorId))),
      this.puestosDeCondiciones(sinRepetir(lista.map((recibo) => recibo.condicionId))),
      this.datosDeConceptos(sinRepetir(lista.flatMap((recibo) => recibo.lineas.map((linea) => linea.conceptoId)))),
    ]);
    return lista.map((recibo) => ({
      ...recibo,
      codigoDelTrabajador: codigos.get(recibo.trabajadorId) ?? '',
      nombreDelPuesto: puestos.get(recibo.condicionId) ?? '',
      lineas: recibo.lineas.map((linea) => lineaImprimible(linea, datosDeConceptos)),
    }));
  }

  private async codigosDeTrabajadores(ids: string[]): Promise<Map<string, string>> {
    const filas = await transaccionEnCurso()
      .select({ id: trabajadores.id, codigo: trabajadores.codigo })
      .from(trabajadores)
      .where(inArray(trabajadores.id, ids));
    return new Map(filas.map((fila) => [fila.id, fila.codigo]));
  }

  private async puestosDeCondiciones(ids: string[]): Promise<Map<string, string>> {
    const filas = await transaccionEnCurso()
      .select({ id: condiciones.id, puesto: condiciones.nombreDelPuesto })
      .from(condiciones)
      .where(inArray(condiciones.id, ids));
    return new Map(filas.map((fila) => [fila.id, fila.puesto]));
  }

  private async datosDeConceptos(ids: string[]): Promise<Map<string, DatosDelConcepto>> {
    if (ids.length === 0) return new Map();
    const filas = await transaccionEnCurso()
      .select({
        id: conceptos.id,
        nombre: conceptos.nombre,
        nombreEnRecibo: conceptos.nombreEnRecibo,
        imprimir: conceptos.imprimir,
        orden: conceptos.ordenEnRecibo,
      })
      .from(conceptos)
      .where(inArray(conceptos.id, ids));
    return new Map(
      filas.map((fila) => [
        fila.id,
        { nombre: fila.nombreEnRecibo ?? fila.nombre, imprimir: fila.imprimir, orden: fila.orden },
      ]),
    );
  }
}

function lineaImprimible(linea: ReciboDto['lineas'][number], datos: Map<string, DatosDelConcepto>): LineaImprimible {
  const concepto = datos.get(linea.conceptoId);
  return {
    ...linea,
    nombreDelConcepto: concepto?.nombre ?? linea.codigo,
    imprimir: concepto?.imprimir ?? true,
    ordenEnRecibo: concepto?.orden ?? 0,
  };
}
