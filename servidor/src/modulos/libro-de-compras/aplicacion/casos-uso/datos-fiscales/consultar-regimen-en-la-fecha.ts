import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { primerDiaDelMes } from '../../../dominio/periodo-del-libro.js';
import type { RepositorioDeDatosFiscalesDeEmpresa } from '../../puertos/repositorios-de-datos-fiscales.js';

interface Dependencias {
  unidadDeTrabajo: UnidadDeTrabajo;
  datosFiscalesDeEmpresa: RepositorioDeDatosFiscalesDeEmpresa;
}

/** El régimen de IVA y de ISR de la empresa en una fecha; `regimenIsr` es `null` si el ISR no aplica a su régimen. */
export interface RegimenEnLaFecha {
  regimenIva: string;
  regimenIsr: string | null;
}

/**
 * Atiende la orden `libro-de-compras.regimen_en_la_fecha`: con el historial fiscal de la empresa dice qué régimen regía
 * en la fecha (el escalón del mes de esa fecha). Multimoneda lo usa para la sugerencia fiscal del diferencial cambiario.
 * Corre en la transacción de quien pregunta; sin datos fiscales guardados responde `null` (no se sugiere nada).
 */
export class ConsultarRegimenEnLaFecha {
  constructor(private readonly dependencias: Dependencias) {}

  /** @throws PeriodoInvalido si la fecha no es `AAAA-MM-DD`. */
  ejecutar(operador: Operador, fecha: string): Promise<RegimenEnLaFecha | null> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const periodo = primerDiaDelMes(fecha);
      const datos = await this.dependencias.datosFiscalesDeEmpresa.vigenteEn(operador.empresaId, periodo);
      if (!datos) return null;
      const { regimenIva, regimenIsr } = datos.instantanea();
      return { regimenIva, regimenIsr };
    });
  }
}
