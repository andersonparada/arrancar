import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { ActivoInvalido } from '../../../dominio/errores-de-activo.js';
import type { DependenciasDeDepreciacionDelMes } from './dependencias-de-origen.js';

/** Lo que pide el módulo de origen (la orden `activos-fijos.depreciacion_del_mes`). */
export interface DepreciacionDelMesPedida {
  activoIds?: string[];
  localidadId?: string;
  mes: string;
}

/** La depreciación contable de un activo en el mes y si ese mes ya está cerrado en Activos fijos. */
export interface DepreciacionDelMes {
  activoId: string;
  claseIncisoFiscal: string;
  localidadId: string | null;
  montoCentavos: number;
  cerrada: boolean;
}

const PRIMER_DIA = /^\d{4}-(0[1-9]|1[0-2])-01$/;

export class ObtenerDepreciacionDelMes {
  constructor(private readonly dependencias: DependenciasDeDepreciacionDelMes) {}

  /**
   * La depreciación contable del mes por activo, para que el módulo de origen la cargue (maquinaria a una bolsa,
   * plantación a su campaña). Solo lee: el mes cerrado da lo que depreciaron las cuotas vigentes; el que todavía no se
   * cierra responde `cerrada: false` con monto cero, para que quien pregunta no cargue algo que puede cambiar.
   * @throws ActivoInvalido si `mes` no es el primer día de un mes (`aaaa-mm-01`).
   */
  ejecutar(operador: Operador, pedido: DepreciacionDelMesPedida): Promise<DepreciacionDelMes[]> {
    const { unidadDeTrabajo, cierres, lector } = this.dependencias;
    if (!PRIMER_DIA.test(pedido.mes)) throw new ActivoInvalido('El mes se escribe como el primer día: aaaa-mm-01.');
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const ultimo = await cierres.ultimoMesCerrado();
      const cerrada = ultimo !== null && pedido.mes <= ultimo;
      const filas = await lector.delMes({ ...pedido, periodo: pedido.mes });
      return filas.map(({ incisoFiscal, montoCentavos, ...resto }) => ({
        ...resto,
        claseIncisoFiscal: incisoFiscal,
        montoCentavos: cerrada ? montoCentavos : 0,
        cerrada,
      }));
    });
  }
}
