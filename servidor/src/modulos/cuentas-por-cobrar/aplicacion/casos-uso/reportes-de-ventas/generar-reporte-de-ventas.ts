import { AccesoDenegado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { PermisosDeUsuario } from '../../../../core/identidad/aplicacion/puertos/contextos-vecinos.js';
import { exigirQueQuepaEnPantalla, rangoDelReporte } from '../../../dominio/reportes-de-cartera/rango.js';
import type { CuerpoDeReporte, ReporteDeVentasDto } from '../../../dominio/reportes-de-ventas/reporte.js';
import { CasoDeUsoConFuncion, exento, type GuardiaDeFunciones } from '../../guardia-de-funciones.js';
import type { DefinicionDeReporte, SolicitudDeReporte } from '../../reportes-de-ventas/definicion-de-reporte.js';
import { RECURSO_DE_CAJAS } from '../../ve-todas-las-cajas.js';
import { tienePermiso } from '../../tiene-permiso.js';

export interface NombresParaElFiltro {
  nombres(solicitud: SolicitudDeReporte): Promise<[string, string][]>;
}

export interface DependenciasDeReportesDeVentas {
  guardia: GuardiaDeFunciones;
  reloj: Reloj;
  permisos: PermisosDeUsuario;
  filtros: NombresParaElFiltro;
}

const AVISO_PARCIAL = 'PARCIAL: solo incluye las cajas que usted puede ver.';

/** Un reporte de ventas o de caja: período, permisos, marca PARCIAL y filtros son iguales en todos (§15.1). */
export class GenerarReporteDeVentas extends CasoDeUsoConFuncion<SolicitudDeReporte, ReporteDeVentasDto> {
  readonly requisito = exento('Solo lee; con las funciones apagadas los reportes quedan de solo lectura');

  constructor(
    private readonly definicion: DefinicionDeReporte,
    private readonly dependencias: DependenciasDeReportesDeVentas,
  ) {
    super(dependencias.guardia);
  }

  protected async correr(operador: Operador, solicitud: SolicitudDeReporte): Promise<ReporteDeVentasDto> {
    const puede = await this.permisosDe(operador);
    const { permiso, armar, periodo } = this.definicion;
    if (permiso && !puede(permiso)) throw new AccesoDenegado();
    const hoy = await this.dependencias.reloj.hoy(operador);
    const rango = periodo === 'rango' ? rangoDelReporte(solicitud, hoy) : { desde: hoy, hasta: hoy };
    const cuerpo = await armar({ operador, solicitud, rango, hoy, puede });
    const lineas = cuerpo.secciones.reduce((total, { filas }) => total + filas.length, 0);
    exigirQueQuepaEnPantalla(lineas, solicitud.sinTope ?? false);
    return this.presentar(operador, { cuerpo, solicitud, rango });
  }

  private async presentar(
    operador: Operador,
    datos: { cuerpo: CuerpoDeReporte; solicitud: SolicitudDeReporte; rango: { desde: string; hasta: string } },
  ): Promise<ReporteDeVentasDto> {
    const { cuerpo, solicitud, rango } = datos;
    const { titulo, periodo, siempreCompleto } = this.definicion;
    const parcial = !siempreCompleto && !(operador.recursosAlcanceTotal ?? []).includes(RECURSO_DE_CAJAS);
    const nombres = await this.dependencias.filtros.nombres(solicitud);
    return {
      titulo,
      desde: periodo === 'rango' ? rango.desde : null,
      hasta: rango.hasta,
      filtros: nombres.map(([etiqueta, valor]) => `${etiqueta}: ${valor}`).join(' · '),
      parcial,
      notas: [...(parcial ? [AVISO_PARCIAL] : []), ...(cuerpo.notas ?? [])],
      totales: cuerpo.totales,
      secciones: cuerpo.secciones,
    };
  }

  private async permisosDe(operador: Operador): Promise<(permiso: string) => boolean> {
    const asignados = await this.dependencias.permisos.enCuenta(operador.usuarioId, operador.cuentaId);
    return (permiso) => operador.esSuperacceso || tienePermiso(asignados, `cuentas-por-cobrar.${permiso}`);
  }
}
