import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { armarCambiosEnElPatrimonio } from '../../../dominio/estados/cambios-en-el-patrimonio.js';
import { primerDiaDelEjercicio, ultimoDiaDelEjercicio } from '../../../dominio/estados/fechas-de-estados.js';
import type { SeccionDeEstado } from '../../../dominio/estados/estado.js';
import type { CambiosEnElPatrimonioDto } from '../../dto/estados.dto.js';
import { aperturaDelRango } from './apertura-del-rango.js';
import { ArmadorDeEstados } from './armador-de-estados.js';
import { encabezadoDeEstado, type DependenciasDeEstados } from './dependencias-de-estados.js';
import { notasDelPatrimonio } from './notas-de-la-apertura.js';

export interface FiltroDeCambiosEnElPatrimonio {
  ejercicio: number;
  /** Corte dentro del ejercicio (para un libro impreso hasta cierto mes); sin él, todo el ejercicio. */
  hasta?: string;
}

interface ImportesDeCambios {
  inicialCentavos: number;
  variacionCentavos: number;
  finalCentavos: number;
}

const formato = ({ inicialCentavos, variacionCentavos, finalCentavos }: ImportesDeCambios) => ({
  inicial: deCentavos(inicialCentavos),
  variacion: deCentavos(variacionCentavos),
  final: deCentavos(finalCentavos),
});

const patrimonioDe = (secciones: readonly SeccionDeEstado[]) => secciones.find((s) => s.clave === 'patrimonio')!;

export class VerCambiosEnElPatrimonio {
  private readonly armador: ArmadorDeEstados;

  constructor(private readonly dependencias: DependenciasDeEstados) {
    this.armador = new ArmadorDeEstados(dependencias.consultas);
  }

  /**
   * El estado de cambios en el patrimonio de un ejercicio: capital, aportes, reservas, superávit, resultados
   * acumulados y resultado del ejercicio, con lo que había al empezar, la variación y lo que hay al terminar.
   */
  ejecutar(operador: Operador, filtro: FiltroDeCambiosEnElPatrimonio): Promise<CambiosEnElPatrimonioDto> {
    const desde = primerDiaDelEjercicio(filtro.ejercicio);
    const hasta = filtro.hasta ?? ultimoDiaDelEjercicio(filtro.ejercicio);
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const cuentas = await this.dependencias.consultas.cuentas();
      const inicial = await this.armador.balanceAlInicio({ desde, hasta }, cuentas);
      const final = await this.armador.balanceAl(hasta, cuentas);
      const cambios = armarCambiosEnElPatrimonio(patrimonioDe(inicial.secciones), patrimonioDe(final.secciones));
      return {
        ...(await encabezadoDeEstado(this.dependencias, { operador, ejercicio: filtro.ejercicio })),
        desde,
        hasta,
        filas: cambios.filas.map((fila) => ({ clave: fila.clave, nombre: fila.nombre, ...formato(fila) })),
        total: formato(cambios),
        notas: notasDelPatrimonio(await aperturaDelRango(this.dependencias, { desde, hasta }, cuentas)),
      };
    });
  }
}
