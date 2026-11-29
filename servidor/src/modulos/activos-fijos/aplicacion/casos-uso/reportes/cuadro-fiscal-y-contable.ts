import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { cifrasDeLibros } from '../../../dominio/reportes/cifras-de-libros.js';
import type { CuadroFiscalYContableDto, FilaDelCuadroDto } from '../../dto/reportes.dto.js';
import type { FilaDeActivoParaReporte } from '../../puertos/consultas-de-reportes.js';
import { corteDelReporte } from './corte-del-reporte.js';
import type { DependenciasDeReportes } from './dependencias-de-reportes.js';
import { isrDelCuadro } from './isr-del-cuadro.js';
import { sumasDeLibros } from './sumas-de-libros.js';

export interface FiltroDelCuadro {
  /** El mes de corte (`aaaa-mm-01`); sin él, el último mes cerrado. */
  corte?: string;
  /** El año de la depreciación fiscal; sin él, el del corte. */
  anio?: number;
}

function filaDelCuadro(activo: FilaDeActivoParaReporte): FilaDelCuadroDto {
  const cifras = cifrasDeLibros(activo);
  return {
    ...{ activoId: activo.id, codigo: activo.codigo, descripcion: activo.descripcion, claseNombre: activo.claseNombre },
    valorEnLibros: deCentavos(cifras.valorEnLibrosCentavos),
    valorFiscalPorDepreciar: deCentavos(cifras.valorFiscalPorDepreciarCentavos),
    diferenciaTemporaria: deCentavos(cifras.diferenciaTemporariaCentavos),
  };
}

function totalDelCuadro(activos: readonly FilaDeActivoParaReporte[]): CuadroFiscalYContableDto['total'] {
  const { valorEnLibros, valorFiscalPorDepreciar } = sumasDeLibros(activos);
  const diferencia = activos.reduce((suma, activo) => suma + cifrasDeLibros(activo).diferenciaTemporariaCentavos, 0);
  return { valorEnLibros, valorFiscalPorDepreciar, diferenciaTemporaria: deCentavos(diferencia) };
}

/** «Cuadro fiscal y contable» (§13): valor en libros, valor fiscal por depreciar y diferencia temporaria por activo. */
export class CuadroFiscalYContable {
  constructor(private readonly dependencias: DependenciasDeReportes) {}

  /**
   * Con ISR sobre las utilidades suma la depreciación fiscal del año y el activo neto contable del cierre del año anterior.
   * @throws SinMesCerrado o CorteSinCerrar si el corte no es un mes cerrado.
   */
  ejecutar(operador: Operador, filtro: FiltroDelCuadro): Promise<CuadroFiscalYContableDto> {
    const { unidadDeTrabajo, cierres, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const corte = await corteDelReporte({ cierres, consultas }, filtro.corte);
      const anio = filtro.anio ?? Number(corte.periodo.slice(0, 4));
      const activos = await consultas.activos({ corte, tiposDeRegistro: ['activo'] });
      const conIsr = (await consultas.regimenDelCierre(corte.periodo)) === 'utilidades';
      return {
        corte: corte.periodo,
        anio,
        filas: activos.map(filaDelCuadro),
        total: totalDelCuadro(activos),
        isr: conIsr ? await isrDelCuadro({ cierres, consultas }, corte, anio) : null,
      };
    });
  }
}
