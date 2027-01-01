import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import '../../core/contratos/contabilidad.contratos.js';
import '../../core/contratos/empresas.contratos.js';
import '../../core/contratos/inventarios-produccion.contratos.js';
import '../../core/contratos/produccion-reportes.contratos.js';
import { mediador } from '../../core/mediador/contexto.js';
import type { PeriodoDeReporte } from '../aplicacion/puertos/consultas-de-reportes.js';
import type { DatosAjenosDeReportes, RenglonDeReporte } from '../aplicacion/puertos/datos-ajenos-de-reportes.js';

export class DatosAjenosDeReportesEnMediador implements DatosAjenosDeReportes {
  async medir(operador: Operador, renglones: RenglonDeReporte[]) {
    const datos = { renglones, aceptarInactivos: true };
    return (await mediador.enviar(operador, 'inventarios.medir_renglones', datos)).renglones;
  }

  async ventas(operador: Operador, { desde, hasta }: PeriodoDeReporte, articuloIds: string[]) {
    const datos = { desde, hasta, articuloIds };
    const [respuesta] = await mediador.preguntarATodos(operador, 'produccion.ventas_de_articulos', datos);
    return respuesta?.respuesta ?? null;
  }

  async gastoDelMes(operador: Operador, mes: { anio: number; mes: number }) {
    const [respuesta] = await mediador.preguntarATodos(operador, 'produccion.gasto_del_mes', mes);
    return respuesta?.respuesta ?? null;
  }

  async ajusteDeLoSalido(operador: Operador) {
    const [respuesta] = await mediador.preguntarATodos(operador, 'contabilidad.politica_de_inventarios', {});
    return respuesta?.respuesta.ajusteDeLoSalido ?? null;
  }

  async empresa(operador: Operador) {
    const datos = await mediador.enviar(operador, 'empresas.obtener_datos_de_empresa', {
      empresaId: operador.empresaId,
    });
    return { nombre: datos.razonSocial ?? datos.nombre, nit: datos.nit };
  }
}
