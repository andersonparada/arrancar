import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { HallazgoDeOtroModuloEnElCierre } from '../../../../core/contratos/inventarios.contratos.js';
import { finDelMes } from '../../../dominio/costos.js';
import { lotesPorPonerAlDia } from '../costos/grupos-de-ajuste.js';
import type { DependenciasDeOrdenes } from './dependencias-de-ordenes.js';

const DICIEMBRE = '12';

/** Con los costos sin poner al día: avisa de enero a noviembre y en diciembre no deja cerrar (§10.5). */
function hallazgoDeCostos(lotes: number, esDiciembre: boolean): HallazgoDeOtroModuloEnElCierre {
  const cuantos = lotes === 1 ? '1 lote' : `${lotes} lotes`;
  return {
    codigo: 'costos_de_lotes_por_poner_al_dia',
    nivel: esDiciembre ? 'bloquea' : 'aviso',
    mensaje:
      `Cambió el costo de lo ya usado en ${cuantos} (una compra anotada después, un flete, una rebaja u otro lote anotado con la misma fecha). ` +
      'Ponga al día los costos' +
      (esDiciembre ? ' antes de cerrar diciembre.' : '.'),
    enlace: { texto: 'Ver los costos por poner al día', ruta: '/produccion/costos' },
  };
}

const SIN_SUELDOS_NI_GAS: HallazgoDeOtroModuloEnElCierre = {
  codigo: 'lotes_sin_sueldos_ni_gas',
  nivel: 'aviso',
  mensaje:
    'Este año se anotaron lotes sin sumar los sueldos ni el gas al costo de lo que se hace aquí. Si tiene contador, ' +
    'consúltelo antes de cerrar el año.',
};

/** Lo que Producción dice al cerrar un mes: pérdidas rechazadas, costos por poner al día y, en diciembre, sueldos. */
export class RevisarCierreDeProduccion {
  constructor(private readonly dependencias: DependenciasDeOrdenes) {}

  ejecutar(operador: Operador, periodo: string) {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const hallazgos = [
        ...(await this.deLasPerdidas(periodo)),
        ...(await this.deLosCostos(operador, periodo)),
        ...(await this.deLosSueldos(operador, periodo)),
        ...(await this.deLasCorrecciones(periodo)),
      ];
      return hallazgos.length === 0 ? null : { nombreDelModulo: 'Recetas y producción', hallazgos };
    });
  }

  private async deLasPerdidas(periodo: string): Promise<HallazgoDeOtroModuloEnElCierre[]> {
    const lotes = await this.dependencias.consultas.conPerdidaRechazada(finDelMes(periodo));
    if (lotes.length === 0) return [];
    const numeros = lotes.map(({ numero }) => `n.º ${numero}`).join(', ');
    const mensaje = `Hay pérdidas rechazadas en los lotes ${numeros}. Si de verdad se perdió, anule el lote y anótelo de nuevo.`;
    return [{ codigo: 'perdida_rechazada_de_lote', nivel: 'aviso', mensaje }];
  }

  /** Las pendientes avisan; en diciembre no dejan cerrar: después ya no se pueden aprobar (D2 §14). */
  private async deLasCorrecciones(periodo: string): Promise<HallazgoDeOtroModuloEnElCierre[]> {
    const pendientes = await this.dependencias.correcciones.listar({ estado: 'pedida' });
    if (!pendientes.length) return [];
    const numeros = pendientes.map(({ numero }) => `n.º ${numero}`).join(', ');
    return [
      {
        codigo: 'correcciones_de_peso_pendientes',
        nivel: periodo.slice(5, 7) === DICIEMBRE ? 'bloquea' : 'aviso',
        mensaje: `Hay correcciones de peso sin resolver (${numeros}). Apruébelas o rechácelas.`,
        enlace: { texto: 'Ver los lotes', ruta: '/produccion/lotes' },
      },
    ];
  }

  private async deLosCostos(operador: Operador, periodo: string): Promise<HallazgoDeOtroModuloEnElCierre[]> {
    const lotes = await lotesPorPonerAlDia(this.dependencias, operador, finDelMes(periodo));
    return lotes.length === 0 ? [] : [hallazgoDeCostos(lotes.length, periodo.slice(5, 7) === DICIEMBRE)];
  }

  /** Solo en diciembre, con Contabilidad y si hubo lotes. */
  private async deLosSueldos(operador: Operador, periodo: string): Promise<HallazgoDeOtroModuloEnElCierre[]> {
    const { pregunta, politica, costos } = this.dependencias;
    if (periodo.slice(5, 7) !== DICIEMBRE || !(await pregunta.llevaContabilidad(operador))) return [];
    if ((await politica.paraEmpresa(operador)).incluirManoDeObra) return [];
    return (await costos.hayLotesEn(Number(periodo.slice(0, 4)))) ? [SIN_SUELDOS_NI_GAS] : [];
  }
}

/** Lo que Producción dice al cierre contable del año: con lotes por poner al día, su variación no está en cero. */
export class AvisarCostosAlCierreContable {
  constructor(private readonly dependencias: DependenciasDeOrdenes) {}

  ejecutar(operador: Operador, { hasta }: { hasta: string }) {
    if (hasta.slice(5, 7) !== DICIEMBRE) return Promise.resolve(null);
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const lotes = await lotesPorPonerAlDia(this.dependencias, operador, hasta);
      if (lotes.length === 0) return null;
      const etiqueta = 'Lotes de producción con costos por poner al día antes de cerrar el año';
      const aviso = { codigo: 'costos_de_lotes_por_poner_al_dia', etiqueta, cantidad: lotes.length };
      return [{ ...aviso, montoCentavos: null, pideMotivo: true }];
    });
  }
}
