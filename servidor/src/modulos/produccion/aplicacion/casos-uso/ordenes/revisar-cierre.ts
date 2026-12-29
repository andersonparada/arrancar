import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { HallazgoDeOtroModuloEnElCierre } from '../../../../core/contratos/inventarios.contratos.js';
import type { DependenciasDeOrdenes } from './dependencias-de-ordenes.js';

const finDelMes = (periodo: string) => {
  const [anio, mes] = periodo.split('-').map(Number) as [number, number];
  return new Date(Date.UTC(anio, mes, 0)).toISOString().slice(0, 10);
};

/** Lo que Producción dice al cerrar un mes: los lotes con una pérdida rechazada (aviso, no bloquea). */
export class RevisarCierreDeProduccion {
  constructor(private readonly dependencias: DependenciasDeOrdenes) {}

  ejecutar(operador: Operador, periodo: string) {
    const { unidadDeTrabajo, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const lotes = await consultas.conPerdidaRechazada(finDelMes(periodo));
      if (lotes.length === 0) return null;
      const numeros = lotes.map(({ numero }) => `n.º ${numero}`).join(', ');
      const hallazgo: HallazgoDeOtroModuloEnElCierre = {
        codigo: 'perdida_rechazada_de_lote',
        nivel: 'aviso',
        mensaje: `Hay pérdidas rechazadas en los lotes ${numeros}. Si de verdad se perdió, anule el lote y anótelo de nuevo.`,
      };
      return { nombreDelModulo: 'Recetas y producción', hallazgos: [hallazgo] };
    });
  }
}
