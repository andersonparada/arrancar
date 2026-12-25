import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { CuentaDelBalance, MovimientoDeCuenta } from '../../../dominio/reportes/balance-de-comprobacion.js';
import { ReporteDemasiadoGrande, exigirRangoValido } from '../../../dominio/reportes/errores-de-reportes.js';
import { conSaldoCorrido } from '../../../dominio/reportes/saldo-corrido.js';
import { cuentasDeDetalleSegun, type SeleccionDeCuentas } from '../../../dominio/reportes/seleccion-de-cuentas.js';
import type { MayorDeCuentaDto, MayorDto } from '../../dto/reporte.dto.js';
import type { LineaDeLibro, RangoDeFechas } from '../../puertos/puertos-de-reportes.js';
import { TOPE_DE_LINEAS_DEL_REPORTE, type DependenciasDeReportes } from './dependencias-de-reportes.js';
import { movimientoDeLibro, sumasDe } from './formato-de-reportes.js';

export interface FiltroDelMayor extends SeleccionDeCuentas, RangoDeFechas {
  pagina: number;
  tamano: number;
}

const conMovimiento = ({ inicialCentavos, debeCentavos, haberCentavos }: MovimientoDeCuenta) =>
  inicialCentavos !== 0 || debeCentavos !== 0 || haberCentavos !== 0;

function mayorDeCuenta(datos: {
  cuenta: CuentaDelBalance;
  inicial: number;
  lineas: readonly LineaDeLibro[];
}): MayorDeCuentaDto {
  const { cuenta, inicial, lineas } = datos;
  const { movimientos, saldoFinalCentavos } = conSaldoCorrido(inicial, lineas);
  const { debeCentavos, haberCentavos } = sumasDe(lineas);
  return {
    cuentaId: cuenta.id,
    codigo: cuenta.codigo,
    nombre: cuenta.nombre,
    saldoAnterior: deCentavos(inicial),
    movimientos: movimientos.map(movimientoDeLibro),
    debe: deCentavos(debeCentavos),
    haber: deCentavos(haberCentavos),
    saldoFinal: deCentavos(saldoFinalCentavos),
  };
}

/**
 * El Libro Mayor: por cuenta de detalle, el saldo anterior, los movimientos del rango con su saldo corrido y el saldo
 * final. Todas las cuentas arrastran el saldo anterior al `desde`; las de resultados quedan en cero solo si su ejercicio ya se cerró.
 * Se pagina por cuenta; pedir una cuenta de arriba trae las de detalle que cuelgan de ella (`reportes.ver`).
 */
export class VerMayor {
  constructor(private readonly dependencias: Pick<DependenciasDeReportes, 'unidadDeTrabajo' | 'saldos'>) {}

  async ejecutar(operador: Operador, filtro: FiltroDelMayor): Promise<MayorDto> {
    exigirRangoValido(filtro.desde, filtro.hasta);
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, () => this.armar(filtro));
  }

  /** La cuenta por la que se filtra (puede ser una de arriba), para decirlo en el encabezado del Excel. */
  async cuentaElegida(operador: Operador, cuentaId: string): Promise<CuentaDelBalance | undefined> {
    const cuentas = await this.dependencias.unidadDeTrabajo.ejecutar(operador, () =>
      this.dependencias.saldos.cuentas(),
    );
    return cuentas.find(({ id }) => id === cuentaId);
  }

  private async armar(filtro: FiltroDelMayor): Promise<MayorDto> {
    const { saldos } = this.dependencias;
    const rango = { desde: filtro.desde, hasta: filtro.hasta, porPeriodo: filtro.porPeriodo };
    const todas = await saldos.cuentas();
    if (filtro.cuentaId && !todas.some((cuenta) => cuenta.id === filtro.cuentaId))
      throw new RecursoNoEncontrado('La cuenta');
    const elegidas = cuentasDeDetalleSegun(todas, filtro);
    const movimientos = await saldos.movimientos({ rango, cuentaIds: elegidas.map(({ id }) => id) });
    const iniciales = new Map(movimientos.filter(conMovimiento).map((m) => [m.cuentaId, m.inicialCentavos]));
    const conSaldo = elegidas.filter((cuenta) => iniciales.has(cuenta.id));
    const pagina = conSaldo.slice((filtro.pagina - 1) * filtro.tamano, filtro.pagina * filtro.tamano);
    const lineas = await this.lineasDe(pagina, rango);
    return {
      total: conSaldo.length,
      cuentas: pagina.map((cuenta) =>
        mayorDeCuenta({
          cuenta,
          inicial: iniciales.get(cuenta.id) ?? 0,
          lineas: lineas.filter((linea) => linea.cuentaId === cuenta.id),
        }),
      ),
    };
  }

  private async lineasDe(cuentas: readonly CuentaDelBalance[], rango: RangoDeFechas): Promise<LineaDeLibro[]> {
    const tope = TOPE_DE_LINEAS_DEL_REPORTE;
    const lineas = await this.dependencias.saldos.lineas({ rango, cuentaIds: cuentas.map(({ id }) => id), tope });
    if (lineas.length > tope) throw new ReporteDemasiadoGrande(tope);
    return lineas;
  }
}
