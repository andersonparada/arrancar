import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { fechasDeClave, mesesAtrasados, mesesDesdeElInicio } from '../../../dominio/cierre/calendario-de-cierre.js';
import type { CifraDeCierre, HallazgoDeCierre, RevisionDeCierre } from '../../../dominio/cierre/revision-de-cierre.js';
import { exigeMotivo } from '../../../dominio/cierre/revision-de-cierre.js';
import { hallazgoDeDiciembreAbierto } from '../../../dominio/cierre/ejercicios-pendientes.js';
import { ContabilidadSinIniciar } from '../../../dominio/errores.js';
import type { InicioContable } from '../../../dominio/inicio.js';
import { MES_DE_CIERRE, type ClaveDePeriodo } from '../../../dominio/periodo.js';
import type { ReprocesoDelCierre } from '../../dto/cierre.dto.js';
import type { ResultadoDeReproceso } from '../../dto/hecho.dto.js';
import { LIMITE_DE_REPROCESO } from '../hechos/dependencias-de-hechos.js';
import type { DependenciasDeCierre } from './dependencias-de-cierre.js';
import {
  hallazgoDeHechos,
  hallazgoDeMesesAtrasados,
  hallazgoDeNotasAntiguas,
  hallazgoDeSoportesAntiguos,
  hallazgoDeReclasificaciones,
  hallazgoDeCostosDeActivos,
  hallazgoDeSoportesRetirados,
  hallazgoDePartidasSinContabilizar,
  hallazgoDeRegistrosTardios,
  hallazgoDelCorteDeProveedores,
  hallazgosDeAvisos,
} from './hallazgos-del-mes.js';
import { seArmoSinInventarios } from '../../../dominio/hechos/saldos-de-bodega-en-la-apertura.js';
import { hallazgoDeAperturaSinArmar, hallazgoDeSaldosFueraDeLaApertura } from './hallazgo-de-apertura-sin-armar.js';
import { hallazgosDeVentasSinFactura } from './hallazgos-de-ventas-sin-factura.js';
import { hallazgoDeLineasSinTercero } from './hallazgo-de-lineas-sin-tercero.js';
import { hallazgoDeResultadosDeApertura } from './hallazgo-de-resultados-de-apertura.js';
import {
  hallazgoDeLaVariacionDeProduccion,
  hallazgoDeLoPasadoDeMas,
} from '../../../dominio/cierre/costos-de-produccion.js';
import { huellaDeLaRevision } from './huella-de-la-revision.js';
import { RevisorDeCuentas } from './revisor-de-cuentas.js';

/** Cuántas veces se reprocesa de una vez antes de revisar: cada pasada resuelve hasta un tope de eventos. */
const PASADAS_DE_REPROCESO = 5;

/** La revisión armada, con su huella y lo que el reproceso previo hizo. */
export interface RevisionArmada {
  revision: RevisionDeCierre;
  huella: string;
  exigeMotivo: boolean;
  reproceso: ReprocesoDelCierre;
}

/** El 13 cubre un solo día: al cerrar el año a los módulos se les pregunta por todo diciembre. */
const fechasDeLosAvisos = (clave: ClaveDePeriodo) =>
  fechasDeClave(clave.mes === MES_DE_CIERRE ? { ...clave, mes: 12 } : clave);

const resueltos = (resultado: ResultadoDeReproceso) => resultado.revisados - resultado.conError;

/** Suma dos pasadas; lo que sigue con error es lo que dejó la última. */
const sumar = (anterior: ResultadoDeReproceso, ultima: ResultadoDeReproceso): ResultadoDeReproceso => ({
  revisados: anterior.revisados + ultima.revisados,
  contabilizados: anterior.contabilizados + ultima.contabilizados,
  sinPartida: anterior.sinPartida + ultima.sinPartida,
  anterioresAlInicio: anterior.anterioresAlInicio + ultima.anterioresAlInicio,
  conError: ultima.conError,
});

const cifra = (clave: string, etiqueta: string, valor: string | number): CifraDeCierre => ({
  clave,
  etiqueta,
  valor: String(valor),
});

/**
 * Arma la lista de control de un mes (§3.7): primero reprocesa los hechos (ningún período se cierra sin haber
 * procesado lo que llegó mientras Contabilidad estaba apagada) y luego revisa el mes. Escribe solo lo que el reproceso
 * escribe: corre dentro de la transacción de quien revisa o cierra, con el candado de contabilizar ya tomado.
 */
export class ArmadorDeRevision {
  private readonly cuentas: RevisorDeCuentas;

  constructor(private readonly dependencias: DependenciasDeCierre) {
    this.cuentas = new RevisorDeCuentas(dependencias);
  }

  private async deLosModulos(
    operador: Operador,
    { clave, fechaDeInicio }: { clave: ClaveDePeriodo; fechaDeInicio: string },
  ): Promise<HallazgoDeCierre[]> {
    const rango = { ...fechasDeLosAvisos(clave), fechaDeInicio };
    return hallazgosDeAvisos(await this.dependencias.avisosDeModulos.delMes(operador, rango));
  }

  /** @throws ContabilidadSinIniciar si la empresa aún no tiene fecha de inicio. */
  async armar(operador: Operador, clave: ClaveDePeriodo): Promise<RevisionArmada> {
    const inicio = await this.dependencias.inicios.obtener('compartido');
    if (!inicio) throw new ContabilidadSinIniciar();
    const reproceso = await this.contarErrores(await this.reprocesar(operador), clave);
    const revision: RevisionDeCierre = {
      periodo: clave,
      hallazgos: [
        ...(await this.delMes(clave)),
        ...(await this.deProduccion(operador, clave)),
        ...(await this.deLosModulos(operador, { clave, fechaDeInicio: inicio.fecha })),
        ...(await this.cuentas.revisar(operador, clave)),
        ...(await this.deLasVentasSinFactura(operador, clave)),
        ...(await this.delCalendario(operador, { clave, inicio })),
        ...(await this.deLaApertura(clave, inicio)),
      ],
      cifras: await this.cifras(clave),
    };
    return { revision, huella: huellaDeLaRevision(revision), exigeMotivo: exigeMotivo(revision.hallazgos), reproceso };
  }

  private async deLasVentasSinFactura(operador: Operador, clave: ClaveDePeriodo) {
    const datos = await this.dependencias.ventasSinFactura.leer(operador, fechasDeLosAvisos(clave).hasta);
    return datos ? hallazgosDeVentasSinFactura(datos) : [];
  }

  /** Con Producción apagada no se revisa ni se nombra. */
  private async deProduccion(operador: Operador, clave: ClaveDePeriodo) {
    const { modulosActivos, consultas } = this.dependencias;
    if (!(await modulosActivos.de(operador)).has('produccion')) return [];
    return [
      ...hallazgoDeLoPasadoDeMas(await consultas.costosDeProduccion(clave), clave.mes),
      ...hallazgoDeLaVariacionDeProduccion(await consultas.saldoDeLaVariacionDeProduccion(clave), clave.mes),
    ];
  }

  private async deLaApertura(clave: ClaveDePeriodo, inicio: InicioContable) {
    const resultados = await this.dependencias.consultas.resultadosDeLaApertura();
    const fuera = seArmoSinInventarios(inicio)
      ? await this.dependencias.consultas.saldosDeBodegaAntesDe(inicio.fecha)
      : 0;
    return [
      ...hallazgoDeAperturaSinArmar(inicio),
      ...hallazgoDeSaldosFueraDeLaApertura(fuera),
      ...hallazgoDeResultadosDeApertura({ clave, inicio, resultados }),
    ];
  }

  private async reprocesar(operador: Operador): Promise<ResultadoDeReproceso> {
    const { reprocesador } = this.dependencias;
    let ultima = await reprocesador.ejecutar(operador);
    let total = ultima;
    for (let pasada = 1; pasada < PASADAS_DE_REPROCESO && resueltos(ultima) >= LIMITE_DE_REPROCESO; pasada += 1) {
      ultima = await reprocesador.ejecutar(operador);
      total = sumar(total, ultima);
    }
    return total;
  }

  /** Lo que sigue con error se separa en lo que afecta al mes que se cierra y lo de meses posteriores. */
  private async contarErrores(reproceso: ResultadoDeReproceso, clave: ClaveDePeriodo): Promise<ReprocesoDelCierre> {
    const { hastaElMes, posteriores } = await this.dependencias.consultas.hechosConError(fechasDeClave(clave));
    return { ...reproceso, conError: hastaElMes, conErrorPosteriores: posteriores };
  }

  private async delMes(clave: ClaveDePeriodo) {
    const { consultas, nombresDeEventos } = this.dependencias;
    const fechas = fechasDeClave(clave);
    return [
      ...hallazgoDeHechos({
        sinResolver: await consultas.hechosSinResolver(fechas),
        sinHecho: await consultas.eventosSinHecho(nombresDeEventos),
      }),
      ...hallazgoDePartidasSinContabilizar(await consultas.partidasSinContabilizar(fechas)),
      ...hallazgoDeRegistrosTardios(await consultas.registrosTardios(clave)),
      ...hallazgoDeNotasAntiguas(await consultas.hechosConAviso(clave, 'nota_de_ejercicio_anterior')),
      ...hallazgoDeSoportesAntiguos(await consultas.hechosConAviso(clave, 'soporte_de_ejercicio_anterior')),
      ...hallazgoDeSoportesRetirados(await consultas.hechosConAviso(clave, 'soporte_retirado_de_ejercicio_anterior')),
      ...hallazgoDeReclasificaciones(await consultas.hechosConAviso(clave, 'reclasificacion_de_ejercicio_anterior')),
      ...hallazgoDeCostosDeActivos(await consultas.hechosConAviso(clave, 'costo_de_activo_de_ejercicio_anterior')),
      ...hallazgoDeLineasSinTercero(await consultas.lineasSinTercero(clave)),
    ];
  }

  /** Meses abiertos atrasados (P-5, solo aviso), diciembre anterior abierto y el corte de proveedores. */
  private async delCalendario(operador: Operador, datos: { clave: ClaveDePeriodo; inicio: InicioContable }) {
    const { periodos, reloj } = this.dependencias;
    const { clave, inicio } = datos;
    const listados = await periodos.listar();
    const noAbiertos = new Set(
      listados.filter(({ estado }) => estado !== 'abierto').map(({ ejercicio, mes }) => `${ejercicio}-${mes}`),
    );
    const hoy = await reloj.hoy(operador);
    const sinCerrar = mesesDesdeElInicio({ fechaDeInicio: inicio.fecha, hoy }).filter(
      (mes) =>
        !noAbiertos.has(`${mes.ejercicio}-${mes.mes}`) && !(mes.ejercicio === clave.ejercicio && mes.mes === clave.mes),
    );
    return [
      ...hallazgoDeMesesAtrasados(mesesAtrasados(sinCerrar, hoy)),
      ...hallazgoDeDiciembreAbierto({ clave, periodos: listados, fechaDeInicio: inicio.fecha }),
      ...hallazgoDelCorteDeProveedores(clave),
    ];
  }

  private async cifras(clave: ClaveDePeriodo): Promise<CifraDeCierre[]> {
    const resumen = await this.dependencias.consultas.resumenDelMes(clave);
    return [
      cifra('partidas_contabilizadas', 'Partidas contabilizadas del mes', resumen.partidas),
      cifra('total_debe', 'Total del Debe del mes', deCentavos(resumen.debeCentavos)),
      cifra('total_haber', 'Total del Haber del mes', deCentavos(resumen.haberCentavos)),
    ];
  }
}
