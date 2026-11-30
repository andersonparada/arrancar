import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { ultimoDiaDelMes, diciembreDe } from '../../../dominio/reportes/corte.js';
import { activoNetoContable } from '../../../dominio/reportes/cifras-de-libros.js';
import { totalesDeCuotas } from '../../../dominio/reportes/totales-de-cuotas.js';
import type { IsrDelCuadroDto } from '../../dto/reportes.dto.js';
import type { CorteDeReporte } from '../../puertos/consultas-de-reportes.js';
import { primerCorteValido } from './corte-del-reporte.js';
import type { DependenciasDeReportes } from './dependencias-de-reportes.js';

type Lecturas = Pick<DependenciasDeReportes, 'cierres' | 'consultas'>;

/** El activo neto contable (costo − depreciación acumulada contable) al cierre de diciembre del año anterior, o `null`. Sirve también el mes de la carga inicial si es el anterior al primer cierre. */
async function netoDelAnioAnterior({ cierres, consultas }: Lecturas, anio: number): Promise<number | null> {
  const periodo = diciembreDe(anio - 1);
  const [primero, ultimo] = [await primerCorteValido({ cierres, consultas }), await cierres.ultimoMesCerrado()];
  if (!primero || !ultimo || periodo < primero || periodo > ultimo) return null;
  const corte: CorteDeReporte = { periodo, ultimoDia: ultimoDiaDelMes(periodo) };
  return activoNetoContable(await consultas.activos({ corte, tiposDeRegistro: ['activo'] }));
}

/**
 * Lo que el cuadro dice para la empresa con ISR sobre las utilidades (A2, V-4): la depreciación fiscal del año hasta el
 * corte (deducible, también la de los bienes ociosos, que se muestra aparte como riesgo) y el activo neto contable del cierre del año
 * anterior, que es la cifra que usa el ISO. Solo cifras: el reporte no calcula el impuesto.
 */
export async function isrDelCuadro(lecturas: Lecturas, corte: CorteDeReporte, anio: number): Promise<IsrDelCuadroDto> {
  const hasta = corte.periodo < diciembreDe(anio) ? corte.periodo : diciembreDe(anio);
  const desde = `${String(anio).padStart(4, '0')}-01-01`;
  const cuotas = desde <= hasta ? await lecturas.consultas.cuotas({ desde, hasta }, 'fiscal') : [];
  const totales = totalesDeCuotas(cuotas);
  const neto = await netoDelAnioAnterior(lecturas, anio);
  return {
    depreciacionFiscalDelAnio: deCentavos(totales.fiscalCentavos),
    cuotaFiscalDeBienesOciosos: deCentavos(totales.fiscalDeOciososCentavos),
    activoNetoContableDelAnioAnterior: neto === null ? null : deCentavos(neto),
    cierreDelAnioAnterior: diciembreDe(anio - 1),
  };
}
