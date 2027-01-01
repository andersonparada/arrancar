import { AccesoDenegado, RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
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
  modulos: { activosPara(cuentaId: string): Promise<ReadonlySet<string>> };
}

/** Al corte es una sola fecha (hoy si no se dice); a la fecha, siempre hoy. */
function rangoSegun(periodo: DefinicionDeReporte['periodo'], solicitud: SolicitudDeReporte, hoy: string) {
  if (periodo === 'rango') return rangoDelReporte(solicitud, hoy);
  const fecha = periodo === 'al-corte' ? (solicitud.hasta ?? hoy) : hoy;
  return { desde: fecha, hasta: fecha };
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
    await this.exigirElModulo(operador);
    const puede = await this.permisosDe(operador);
    const { permiso, armar, periodo } = this.definicion;
    if (permiso && !puede(permiso)) throw new AccesoDenegado();
    const hoy = await this.dependencias.reloj.hoy(operador);
    const rango = rangoSegun(periodo, solicitud, hoy);
    const estaEncendido = (modulo: string) => this.estaEncendido(operador, modulo);
    const cuerpo = await armar({ operador, solicitud, rango, hoy, puede, estaEncendido });
    const lineas = cuerpo.secciones.reduce((total, { filas }) => total + filas.length, 0);
    exigirQueQuepaEnPantalla(lineas, solicitud.sinTope ?? false);
    return this.presentar(operador, { cuerpo, solicitud, rango, puede });
  }

  private async exigirElModulo(operador: Operador): Promise<void> {
    const { requiereModulo } = this.definicion;
    if (requiereModulo && !(await this.estaEncendido(operador, requiereModulo))) {
      throw new RecursoNoEncontrado('El reporte');
    }
  }

  private async presentar(
    operador: Operador,
    datos: {
      cuerpo: CuerpoDeReporte;
      solicitud: SolicitudDeReporte;
      rango: { desde: string; hasta: string };
      puede: (permiso: string) => boolean;
    },
  ): Promise<ReporteDeVentasDto> {
    const { cuerpo, solicitud, rango, puede } = datos;
    const { titulo, periodo } = this.definicion;
    const avisos = await this.avisosDeAlcance(operador, puede);
    const nombres = await this.dependencias.filtros.nombres(solicitud);
    return {
      titulo,
      desde: periodo === 'rango' ? rango.desde : null,
      hasta: rango.hasta,
      filtros: nombres.map(([etiqueta, valor]) => `${etiqueta}: ${valor}`).join(' · '),
      parcial: avisos.length > 0,
      notas: [...avisos, ...(cuerpo.notas ?? [])],
      totales: cuerpo.totales,
      secciones: cuerpo.secciones,
    };
  }

  /** Un aviso por cada alcance que a quien pide le falta y del que depende el resultado. */
  private async avisosDeAlcance(operador: Operador, puede: (permiso: string) => boolean): Promise<string[]> {
    const { siempreCompleto, otroAlcance } = this.definicion;
    if (siempreCompleto) return [];
    const importa = otroAlcance && (!otroAlcance.soloCon || puede(otroAlcance.soloCon));
    const otro = importa && (await this.estaEncendido(operador, otroAlcance.modulo)) ? [otroAlcance] : [];
    return [{ recurso: RECURSO_DE_CAJAS, aviso: AVISO_PARCIAL }, ...otro]
      .filter(({ recurso }) => !(operador.recursosAlcanceTotal ?? []).includes(recurso))
      .map(({ aviso }) => aviso);
  }

  private async estaEncendido({ cuentaId }: Operador, modulo: string): Promise<boolean> {
    return (await this.dependencias.modulos.activosPara(cuentaId)).has(modulo);
  }

  private async permisosDe(operador: Operador): Promise<(permiso: string) => boolean> {
    const asignados = await this.dependencias.permisos.enCuenta(operador.usuarioId, operador.cuentaId);
    return (permiso) => operador.esSuperacceso || tienePermiso(asignados, `cuentas-por-cobrar.${permiso}`);
  }
}
