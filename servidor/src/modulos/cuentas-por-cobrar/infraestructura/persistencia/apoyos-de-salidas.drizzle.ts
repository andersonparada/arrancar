import { and, asc, desc, eq } from 'drizzle-orm';
import type { Correlativos } from '../../../core/compartido/aplicacion/correlativos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  ConceptosDeGasto,
  ConteosDelDinero,
  NumeradorDeSalidas,
} from '../../aplicacion/puertos/puertos-de-salidas.js';
import { conceptosDeCaja } from './catalogos-de-caja.tablas.js';
import { conteosDeValores } from './conteos-de-valores.tablas.js';

/** El número de la salida, correlativo por empresa y año; sin huecos si la operación se deshace. */
export class NumeradorDeSalidasDrizzle implements NumeradorDeSalidas {
  constructor(private readonly correlativos: Correlativos) {}

  siguiente(fecha: string): Promise<{ numero: number; anio: number }> {
    return this.correlativos.siguiente('cuentas-por-cobrar.salidas-de-valores', fecha);
  }
}

export class ConteosDelDineroDrizzle implements ConteosDelDinero {
  async fechaDelUltimo(): Promise<string | null> {
    const [fila] = await transaccionEnCurso()
      .select({ fecha: conteosDeValores.fecha })
      .from(conteosDeValores)
      .orderBy(desc(conteosDeValores.contadoEn))
      .limit(1);
    return fila?.fecha ?? null;
  }
}

export class ConceptosDeGastoDrizzle implements ConceptosDeGasto {
  listar() {
    return transaccionEnCurso()
      .select({ id: conceptosDeCaja.id, nombre: conceptosDeCaja.nombre })
      .from(conceptosDeCaja)
      .where(and(eq(conceptosDeCaja.tipo, 'gasto'), eq(conceptosDeCaja.activo, true)))
      .orderBy(asc(conceptosDeCaja.nombre));
  }

  async buscar(conceptoId: string) {
    const [fila] = await transaccionEnCurso()
      .select({ nombre: conceptosDeCaja.nombre, tipo: conceptosDeCaja.tipo, activo: conceptosDeCaja.activo })
      .from(conceptosDeCaja)
      .where(eq(conceptosDeCaja.id, conceptoId));
    return fila ? { nombre: fila.nombre, admiteGastos: fila.tipo === 'gasto' && fila.activo } : null;
  }
}
