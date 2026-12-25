import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { HallazgoDeCierre, RevisionDeCierreDeModulo } from '../../../../core/contratos/empresas.contratos.js';
import { hallazgoDeComprasAnteriores, hallazgoDeMesPartido } from '../../../dominio/hallazgos-de-cierre-de-carga.js';
import type { ComprasEmitidasAntes } from '../../puertos/puertos-de-fecha-de-inicio.js';

interface Dependencias {
  unidadDeTrabajo: UnidadDeTrabajo;
  compras: ComprasEmitidasAntes;
}

/**
 * La revisión del Libro de compras al cerrar la carga inicial: cuántas compras registradas se emitieron antes de la
 * fecha de inicio y si el mes de esa fecha queda partido. Ninguno pide motivo.
 *
 * Los textos los arma este módulo y no Empresas a propósito: con el Libro de compras apagado serían falsos.
 */
export class RevisarCierreDeCargaEnElLibro {
  constructor(private readonly dependencias: Dependencias) {}

  /** @returns `null` si no tiene nada que decir. */
  ejecutar(operador: Operador, { fechaDeInicio }: { fechaDeInicio: string }): Promise<RevisionDeCierreDeModulo | null> {
    const { unidadDeTrabajo, compras } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const anteriores = await compras.contarEmitidasAntesDe(fechaDeInicio);
      const hallazgos = [
        hallazgoDeComprasAnteriores(anteriores, fechaDeInicio),
        hallazgoDeMesPartido(fechaDeInicio),
      ].filter((hallazgo): hallazgo is HallazgoDeCierre => hallazgo !== null);
      if (hallazgos.length === 0) return null;
      return { nombreDelModulo: 'Libro de compras', resumen: null, ruta: null, hallazgos, cifras: [] };
    });
  }
}
