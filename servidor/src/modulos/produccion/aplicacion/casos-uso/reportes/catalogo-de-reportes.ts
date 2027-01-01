import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { armarCostoYMargen } from '../../../dominio/reportes/costo-y-margen.js';
import { armarEsperadoContraReal } from '../../../dominio/reportes/esperado-contra-real.js';
import { armarEstadoDeCosto } from '../../../dominio/reportes/estado-de-costo.js';
import { armarRendimiento } from '../../../dominio/reportes/rendimiento.js';
import type { CuerpoDeReporte } from '../../../dominio/reportes/reporte.js';
import { armarTopeDelMes, type MesConGasto } from '../../../dominio/reportes/tope-del-mes.js';
import type { ConsultasDeReportes, PeriodoDeReporte } from '../../puertos/consultas-de-reportes.js';
import type { DatosAjenosDeReportes } from '../../puertos/datos-ajenos-de-reportes.js';
import type { LectorDePoliticaDeProduccion } from '../../puertos/politica-de-produccion.js';
import { deLaReceta, recetasDe } from './filtro-de-receta.js';
import { medirLotes } from './medir-lotes.js';

/** Quién mira: define columnas, avisos de alcance y lo que existe para su empresa. */
export interface VistaDeReporte {
  verCostos: boolean;
  veTodasLasBodegas: boolean;
  veTodasLasCajas: boolean;
  /** Ventas y cobros: apagado no se ofrece ni se nombra; sin su permiso de reportes no se muestran sus ventas. */
  ventas: 'modulo_apagado' | 'sin_permiso' | 'permitido';
  modulos: ReadonlySet<string>;
}

export interface FuentesDeReporte {
  consultas: ConsultasDeReportes;
  ajenos: DatosAjenosDeReportes;
  politica: LectorDePoliticaDeProduccion;
}

export interface Pedido {
  operador: Operador;
  periodo: PeriodoDeReporte;
  vista: VistaDeReporte;
  /** Solo los lotes de esa receta (rendimiento). */
  recetaId?: string;
}

export interface DefinicionDeReporte {
  clave: string;
  titulo: string;
  /** Exige `produccion.costos.ver`. */
  conMontos: boolean;
  /** Solo existe con ese módulo encendido. */
  requiere?: string;
  /** Sus cifras no dependen de las bodegas que se ven. */
  deTodaLaEmpresa?: boolean;
  /** Lo que se le advierte, además, a quien no ve todas las bodegas. */
  notaDeAlcanceParcial?: string;
  leer(fuentes: FuentesDeReporte, pedido: Pedido): Promise<CuerpoDeReporte>;
}

const costoYMargen: DefinicionDeReporte = {
  clave: 'costo-y-margen',
  titulo: 'Costo y margen',
  conMontos: true,
  async leer({ consultas, ajenos }, { operador, periodo, vista }) {
    const productos = await consultas.productos(periodo);
    const articulos = productos.map((p) => p.articuloId);
    const ventas = await ajenos.ventas(operador, periodo, articulos);
    return armarCostoYMargen({ productos, ventas, verVentas: vista.ventas === 'permitido' });
  },
};

export const NOTA_DE_LOS_DE_VARIOS =
  'De los lotes que dan varios productos, «Preparó para» es la materia prima usada; lo que salió de cada producto está ' +
  'en «Rendimiento de los lotes».';

const esperadoContraReal: DefinicionDeReporte = {
  clave: 'esperado-contra-real',
  titulo: 'Esperado contra real',
  conMontos: false,
  async leer({ consultas }, { periodo, vista }) {
    const datos = { lotes: await consultas.lotes(periodo), ingredientes: await consultas.ingredientes(periodo) };
    const conVentas = vista.ventas !== 'modulo_apagado';
    const cuerpo = armarEsperadoContraReal(datos, { verCostos: vista.verCostos, conVentas });
    const deVarios = datos.lotes.some((lote) => lote.rinde === 'varios');
    return deVarios ? { ...cuerpo, notas: [NOTA_DE_LOS_DE_VARIOS, ...cuerpo.notas] } : cuerpo;
  },
};

const rendimiento: DefinicionDeReporte = {
  clave: 'rendimiento',
  titulo: 'Rendimiento de los lotes',
  conMontos: false,
  async leer({ consultas, ajenos, politica }, { operador, periodo, vista, recetaId }) {
    const todos = await consultas.lotesDeVarios(periodo);
    const anotados = deLaReceta(todos, recetaId);
    const lotes = await medirLotes(ajenos, operador, anotados);
    const hayPendiente = anotados.some((lote) => lote.pendiente);
    const { puntosDeAprovechamiento: puntos, diferenciaQuePideExplicacion: porcentaje } =
      await politica.paraEmpresa(operador);
    const tolerancias = { puntos, porcentaje };
    const cuerpo = armarRendimiento({ lotes, hayPendiente }, { verCostos: vista.verCostos, tolerancias });
    const solo = recetaId && anotados[0] ? [`Solo los lotes de «${anotados[0].receta}».`] : [];
    return { ...cuerpo, notas: [...solo, ...cuerpo.notas], recetas: recetasDe(todos) };
  },
};

const estadoDeCosto: DefinicionDeReporte = {
  clave: 'estado-de-costo',
  titulo: 'Estado de costo de producción',
  conMontos: true,
  notaDeAlcanceParcial: 'El estado de costo solo cuadra con la contabilidad viendo todas las bodegas.',
  async leer({ consultas, ajenos }, { operador, periodo, vista }) {
    const datos = await consultas.estadoDeCosto(periodo, { veTodasLasBodegas: vista.veTodasLasBodegas });
    const vendidos = [datos.alVenderCentavos, datos.terminado.vendidoCentavos, datos.enProceso.vendidoCentavos];
    const conVentas = vendidos.some((centavos) => centavos !== 0) || vista.ventas !== 'modulo_apagado';
    const todoAlCosto = (await ajenos.ajusteDeLoSalido(operador)) === 'costo_de_ventas';
    const sinVenderAlCostoCentavos = todoAlCosto ? datos.sinVenderAlCostoCentavos : 0;
    return armarEstadoDeCosto({ ...datos, sinVenderAlCostoCentavos, conVentas });
  },
};

/** Los meses que toca el período, del primero al último. */
export function mesesDe({ desde, hasta }: PeriodoDeReporte): { anio: number; mes: number }[] {
  const numero = (fecha: string) => Number(fecha.slice(0, 4)) * 12 + Number(fecha.slice(5, 7)) - 1;
  const primero = numero(desde);
  return Array.from({ length: numero(hasta) - primero + 1 }, (_, i) => ({
    anio: Math.floor((primero + i) / 12),
    mes: ((primero + i) % 12) + 1,
  }));
}

const topeDelMes: DefinicionDeReporte = {
  clave: 'tope-del-mes',
  titulo: 'Tope del mes',
  conMontos: true,
  requiere: 'contabilidad',
  deTodaLaEmpresa: true,
  async leer({ ajenos }, { operador, periodo }) {
    const meses: MesConGasto[] = [];
    for (const { anio, mes } of mesesDe(periodo)) {
      const gasto = await ajenos.gastoDelMes(operador, { anio, mes });
      if (gasto) meses.push({ mes: `${anio}-${String(mes).padStart(2, '0')}`, gasto });
    }
    return armarTopeDelMes(meses);
  },
};

export const CATALOGO_DE_REPORTES: readonly DefinicionDeReporte[] = [
  costoYMargen,
  esperadoContraReal,
  rendimiento,
  estadoDeCosto,
  topeDelMes,
];
