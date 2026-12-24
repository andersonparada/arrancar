import type { ColumnaDeReporte, FilaDeReporte } from '../dto/reporte.dto.js';
import { columna, NOTA_DE_ALCANCE, type DefinicionDeReporte } from './definicion-de-reporte.js';
import type { SeccionLeida } from './lectura-de-reporte.js';

/** Otras salidas de los mismos insumos, hechas a mano en Inventarios: fuera de la diferencia, pero a la vista. */
const seccionDeOtrasSalidas = (filas: FilaDeReporte[]): SeccionLeida => ({
  clave: 'otras-salidas-de-insumos',
  titulo: 'Otras salidas de estos insumos (no aplicadas en Cultivos)',
  columnas: [
    columna('mes', 'Mes', 'fecha'),
    columna('articulo', 'Artículo'),
    columna('bodega', 'Bodega'),
    columna('cantidad', 'Cantidad', 'cantidad'),
    columna('costo', 'Costo', 'dinero'),
  ],
  filas,
  sumar: ['costo'],
  notas: [
    'No es diferencia: revise si fueron al campo sin registrarse. Un artículo que no se aplicó en el período no aparece.',
  ],
});

/** Conciliación de insumos: lo aplicado en los ciclos contra las salidas a producción de Cultivos, por artículo y mes. */
export const conciliacionDeInsumos: DefinicionDeReporte = {
  clave: 'conciliacion-de-insumos',
  titulo: 'Conciliación de insumos',
  conMontos: false,
  alcances: ['bodegas'],
  columnas: [
    columna('mes', 'Mes', 'fecha'),
    columna('articulo', 'Artículo'),
    columna('aplicado', 'Aplicado en ciclos', 'cantidad'),
    columna('salido', 'Salidas a producción', 'cantidad'),
    columna('diferencia', 'Diferencia', 'cantidad'),
    columna('costoAplicado', 'Costo aplicado', 'dinero'),
    columna('costoSalido', 'Costo de las salidas', 'dinero'),
  ],
  sumar: ['costoAplicado', 'costoSalido'],
  notas: [
    NOTA_DE_ALCANCE,
    'Una diferencia distinta de cero es insumo que salió a producción desde Cultivos sin aplicarse a un ciclo, o al revés. Las salidas son las de clase «salida a producción» de las bodegas que usted ve cuyo documento nació en Cultivos; las salidas de insumos hechas fuera de Cultivos no cuentan.',
  ],
  async leer({ consultas }, { filtro }) {
    const [filas, otras] = await Promise.all([
      consultas.conciliacionDeInsumos(filtro),
      consultas.otrasSalidasDeInsumos(filtro),
    ]);
    return { filas, secciones: [seccionDeOtrasSalidas(otras)] };
  },
};

/** Con labores de «El día de la cuadrilla» se ven sus cantidades y quién las paga, antes del dinero. */
const conLoDelDia = (columnas: ColumnaDeReporte[]): ColumnaDeReporte[] => [
  ...columnas.filter(({ tipo }) => tipo !== 'dinero'),
  columna('unidades', 'Cantidad', 'cantidad'),
  columna('unidad', 'Unidad'),
  columna('pago', 'Pago'),
  ...columnas.filter(({ tipo }) => tipo === 'dinero'),
];

/** Jornales devengados por ciclo, parcela, labor y trabajador; sin permiso de ver costos salen sin dinero. */
export const jornales: DefinicionDeReporte = {
  clave: 'jornales',
  titulo: 'Jornales por ciclo, parcela y trabajador',
  conMontos: false,
  columnas: [
    columna('ciclo', 'Ciclo'),
    columna('parcela', 'Parcela'),
    columna('labor', 'Labor'),
    columna('trabajador', 'Trabajador'),
    columna('jornales', 'Jornales', 'cantidad'),
    columna('costo', 'Costo de los jornales', 'dinero'),
    columna('cargaLaboral', 'Carga laboral', 'dinero'),
    columna('devengado', 'Devengado', 'dinero'),
  ],
  sumar: ['costo', 'cargaLaboral', 'devengado'],
  notas: [
    NOTA_DE_ALCANCE,
    'Es lo devengado en las labores vigentes. Lo pagado y el saldo de jornales por pagar no salen en este reporte.',
  ],
  async leer({ consultas }, { filtro }) {
    const filas = await consultas.jornales(filtro);
    if (!filas.some(({ pago }) => pago)) return { filas };
    return { filas, columnas: conLoDelDia(jornales.columnas) };
  },
};

/** Los jornales de quien no está en el IGSS y la cuota patronal que no se paga, estimada (no genera partida). */
export const jornalesSinIgss: DefinicionDeReporte = {
  clave: 'jornales-sin-igss',
  titulo: 'Jornales sin IGSS',
  conMontos: true,
  columnas: [
    columna('mes', 'Mes', 'fecha'),
    columna('localidad', 'Localidad'),
    columna('ciclo', 'Ciclo'),
    columna('trabajador', 'Trabajador'),
    columna('jornales', 'Jornales sin afiliar', 'cantidad'),
    columna('base', 'Base', 'dinero'),
    columna('cuotaOmitida', 'Cuota patronal omitida (estimada)', 'dinero'),
  ],
  sumar: ['base', 'cuotaOmitida'],
  notas: [
    NOTA_DE_ALCANCE,
    'La cuota omitida es la base por el factor de cuotas patronales de la empresa o, si es 0, por el de referencia de la instalación. Sirve para evaluar una provisión o una nota de pasivo contingente; no genera partida.',
    'La ley obliga a inscribir en el IGSS a todo trabajador desde el primer día; el IGSS puede cobrar las cuotas atrasadas con recargos.',
  ],
  async leer({ consultas, parametros }, { operador, filtro }) {
    const porcentaje = await parametros.cuotaParaEstimar(operador);
    return { filas: await consultas.jornalesSinIgss({ ...filtro, porcentaje }) };
  },
};

/** Pérdidas del cultivo en pie con su soporte; las que no tienen acta ni denuncia salen marcadas. */
export const perdidas: DefinicionDeReporte = {
  clave: 'perdidas-con-soporte',
  titulo: 'Pérdidas con su soporte',
  conMontos: true,
  columnas: [
    columna('fecha', 'Fecha', 'fecha'),
    columna('ciclo', 'Ciclo'),
    columna('causa', 'Causa'),
    columna('monto', 'Monto', 'dinero'),
    columna('soporte', 'Soporte'),
    columna('referencia', 'Referencia del soporte'),
    columna('sinActa', '¿Sin acta ni denuncia?'),
    columna('actaAdjunta', '¿Documento escaneado?'),
  ],
  sumar: ['monto'],
  notas: [
    NOTA_DE_ALCANCE,
    'Sin acta, denuncia o dictamen válido la pérdida puede no ser deducible. «Informe técnico» y «ninguno» se marcan como sin acta.',
  ],
  leer: async ({ consultas }, { filtro }) => ({ filas: await consultas.perdidas(filtro) }),
};

/** Qué insumo se aplicó, dónde, cuándo y con qué dosis, para las buenas prácticas agrícolas y los compradores. */
export const registroDeAplicaciones: DefinicionDeReporte = {
  clave: 'registro-de-aplicaciones',
  titulo: 'Registro de aplicaciones',
  conMontos: false,
  alcances: ['bodegas'],
  columnas: [
    columna('fecha', 'Fecha', 'fecha'),
    columna('ciclo', 'Ciclo'),
    columna('parcela', 'Parcela'),
    columna('producto', 'Producto'),
    columna('ingredienteActivo', 'Ingrediente activo'),
    columna('registro', 'Registro'),
    columna('cantidad', 'Cantidad', 'cantidad'),
    columna('dosisPorHectarea', 'Dosis por hectárea', 'cantidad'),
    columna('aplicador', 'Aplicador'),
    columna('carenciaHasta', 'No cosechar antes del', 'fecha'),
  ],
  sumar: [],
  notas: [NOTA_DE_ALCANCE],
  async leer({ consultas }, { filtro }) {
    const dentroDeCarencia = await consultas.cosechasEnCarencia(filtro);
    return {
      filas: await consultas.registroDeAplicaciones(filtro),
      secciones: [
        {
          clave: 'cosechas-en-carencia',
          titulo: 'Cosechas dentro de la carencia',
          columnas: [columna('fecha', 'Fecha', 'fecha'), columna('ciclo', 'Ciclo'), columna('cosecha', 'Cosecha')],
          filas: dentroDeCarencia,
          notas: ['Cosechas que se registraron antes de terminar la carencia de una aplicación del ciclo.'],
        },
      ],
    };
  },
};
