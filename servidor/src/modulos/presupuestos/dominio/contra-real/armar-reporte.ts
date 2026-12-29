import { deCentavos } from '../../../core/compartido/dominio/centavos.js';
import type { MedidaDeRubro } from '../rubro.js';
import { Meses, sumarEn } from './acumulado.js';
import type { DatosDelReporte, Fuentes, MovimientoDeSiembra, RubroDelReporte } from './entrada.js';
import { filaDeRubro, filaSinRubro } from './filas.js';
import { Reparto } from './reparto.js';
import type { AvisoDelReporte, ContraRealDto, SeccionDelReporte, SiembrasDelReporte } from './salida.js';

/** El orden en que se leen las secciones. */
const ORDEN: readonly MedidaDeRubro[] = ['gasto', 'compra', 'inversion', 'ingreso', 'solo_dinero'];

/** Si algo de lo que se ve sale de las compras anotadas, donde lo comprado sin documento no está. */
function leeDeLasCompras({ gasto, compra }: Fuentes, rubros: readonly RubroDelReporte[]): boolean {
  if (gasto === 'libro') return true;
  return compra === 'libro' && rubros.some(({ mide }) => mide === 'compra' || mide === 'inversion');
}

function avisosDe({ fuentes, rubros, conCultivos }: DatosDelReporte): AvisoDelReporte[] {
  const avisos: AvisoDelReporte[] = [];
  if (fuentes.gasto === 'libro') avisos.push(fuentes.ingreso ? 'gasto_del_libro_por_aprobacion' : 'sin_contabilidad');
  if (leeDeLasCompras(fuentes, rubros)) avisos.push('compras_sin_documento');
  if (conCultivos && fuentes.gasto === 'libro') avisos.push('incluye_compras_de_siembras');
  if (conCultivos && fuentes.gasto === 'contabilidad') avisos.push('jornales_de_siembra_aparte');
  return avisos;
}

function siembrasDe(movimientos: readonly MovimientoDeSiembra[] | null, meses: Meses): SiembrasDelReporte | null {
  if (!movimientos) return null;
  const porMes = new Map<string, number>();
  const porClase = new Map<string, number>();
  for (const { mes, clase, centavos } of movimientos) {
    if (!meses.lista.includes(mes)) continue;
    sumarEn(porMes, mes, centavos);
    sumarEn(porClase, clase, centavos);
  }
  const de = (clase: string) => deCentavos(porClase.get(clase) ?? 0);
  return {
    porMes: meses.lista.map((mes) => ({ mes, monto: deCentavos(porMes.get(mes) ?? 0) })),
    insumos: de('insumos'),
    manoDeObra: de('mano_de_obra'),
    otros: de('otros'),
  };
}

/**
 * Presupuesto contra lo real (§9 del diseño). `gasto` y `compra` van en secciones separadas y nunca se suman; lo que no
 * tiene rubro sale en «Sin rubro», y el costo de lo vendido, en su propio grupo.
 */
export function armarContraReal(datos: DatosDelReporte): ContraRealDto {
  const meses = new Meses(datos.periodo);
  const reparto = new Reparto(datos).contable().compras(meses).sinContabilizar();
  const contexto = { datos, meses, reparto };
  const seccion = (mide: MedidaDeRubro): SeccionDelReporte => ({
    mide,
    rubros: datos.rubros.filter((r) => r.mide === mide).flatMap((rubro) => filaDeRubro(rubro, contexto) ?? []),
    sinRubro: filaSinRubro(mide === 'solo_dinero' ? undefined : reparto.sinRubro.get(mide), meses),
  });
  const notas = (medida: 'gasto' | 'compra' | 'inversion') => deCentavos(reparto.notasAnteriores.get(medida) ?? 0);
  return {
    meses: meses.lista,
    secciones: ORDEN.map(seccion).filter(({ rubros, sinRubro }) => rubros.length > 0 || sinRubro !== null),
    costoDeLoVendido: filaSinRubro(reparto.sinRubro.get('costo_de_lo_vendido'), meses),
    notasDeComprasAnteriores: { gasto: notas('gasto'), compra: notas('compra'), inversion: notas('inversion') },
    siembras: siembrasDe(datos.siembras, meses),
    avisos: avisosDe(datos),
  };
}
