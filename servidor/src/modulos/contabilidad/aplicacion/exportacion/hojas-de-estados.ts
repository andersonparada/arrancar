import type {
  BalanceGeneralDto,
  EstadoDeResultadosDto,
  ParDeImportesDto,
  SeccionComparativaDto,
} from '../dto/estados.dto.js';
import { fechaCorta } from '../casos-uso/impresion/formato-de-impresion.js';
import { columnaDe, type CuerpoDeHoja, type FilaDeHoja } from './hoja-de-reporte.js';

const columnasComparativas = (actual: string, anterior: string) => [
  columnaDe('Concepto'),
  columnaDe(actual, 'monto'),
  columnaDe(anterior, 'monto'),
];

const filaDe = (nombre: string, par: ParDeImportesDto, destacada = true): FilaDeHoja => ({
  celdas: [nombre, par.actual, par.anterior],
  destacada,
});

const filasDeSeccion = (seccion: SeccionComparativaDto): FilaDeHoja[] => [
  { celdas: [seccion.nombre, null, null], destacada: true },
  ...seccion.filas.map((fila) => filaDe(`   ${fila.nombre}`, fila, false)),
  filaDe(`Total ${seccion.nombre.toLowerCase()}`, seccion),
];

/** Lo que dice la pantalla cuando el balance general no cuadra. */
export const AVISO_DE_BALANCE_SIN_CUADRAR =
  'El activo no es igual al pasivo más el patrimonio. Revise las partidas del período y los enlaces de las cuentas; si sigue igual, avise a su contador.';

/** Como en la pantalla: las secciones del activo y su total, luego el pasivo y el patrimonio con los suyos. */
function filasDelBalanceGeneral(balance: BalanceGeneralDto): FilaDeHoja[] {
  const grupos = [
    { prefijo: 'activo', nombre: 'Total activo', total: balance.totalActivo },
    { prefijo: 'pasivo', nombre: 'Total pasivo', total: balance.totalPasivo },
    { prefijo: 'patrimonio', nombre: 'Total patrimonio', total: balance.totalPatrimonio },
  ];
  return grupos.flatMap(({ prefijo, nombre, total }) => [
    ...balance.secciones.filter(({ clave }) => clave.startsWith(prefijo)).flatMap(filasDeSeccion),
    filaDe(nombre, total),
  ]);
}

export const cuerpoDelBalanceGeneral = (balance: BalanceGeneralDto): CuerpoDeHoja => ({
  columnas: columnasComparativas(`Al ${fechaCorta(balance.corte)}`, `Al ${fechaCorta(balance.corteAnterior)}`),
  filas: filasDelBalanceGeneral(balance),
});

/** El orden en que la pantalla lee las secciones y las utilidades: cada utilidad tras lo que la forma. */
const ORDEN_DE_RESULTADOS = [
  'ingresos',
  'costos',
  'utilidad_bruta',
  'gastos_de_operacion',
  'utilidad_de_operacion',
  'otros',
  'utilidad_antes_del_isr',
  'impuesto',
  'utilidad_neta',
];

function filasDeResultados({ secciones, utilidades }: EstadoDeResultadosDto): FilaDeHoja[] {
  const posicion = (clave: string): number => {
    const lugar = ORDEN_DE_RESULTADOS.indexOf(clave);
    return lugar === -1 ? ORDEN_DE_RESULTADOS.length : lugar;
  };
  const bloques = [
    ...secciones.map((seccion) => ({ clave: seccion.clave, filas: filasDeSeccion(seccion) })),
    ...utilidades.map((utilidad) => ({ clave: utilidad.clave, filas: [filaDe(utilidad.nombre, utilidad)] })),
  ];
  return bloques.sort((a, b) => posicion(a.clave) - posicion(b.clave)).flatMap(({ filas }) => filas);
}

export function cuerpoDelEstadoDeResultados(estado: EstadoDeResultadosDto): CuerpoDeHoja {
  const rango = (desde: string, hasta: string) => `${fechaCorta(desde)} a ${fechaCorta(hasta)}`;
  return {
    columnas: columnasComparativas(
      rango(estado.desde, estado.hasta),
      rango(estado.desdeAnterior, estado.hastaAnterior),
    ),
    filas: filasDeResultados(estado),
  };
}
