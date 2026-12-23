import { columna, NOTA_DE_ALCANCE, notasDeReserva, type DefinicionDeReporte } from './definicion-de-reporte.js';
import { leerContingencia } from './contingencia/leer-contingencia.js';

/**
 * Lo que la empresa debe revisar o corregir para quedar en regla con las leyes laborales, al corte del `hasta` del período.
 * Es un saldo a esa fecha: las relaciones terminadas sin finiquito salen sin importar cuándo terminaron.
 */
export const contingenciaLaboral: DefinicionDeReporte = {
  clave: 'contingencia-laboral',
  titulo: 'Contingencia laboral',
  conMontos: false,
  columnas: [
    columna('aviso', 'Aviso'),
    columna('naturaleza', 'Naturaleza (sugerida)'),
    columna('trabajador', 'Trabajador'),
    columna('desde', 'Desde', 'fecha'),
    columna('detalle', 'Detalle'),
    columna('monto', 'Monto', 'dinero'),
  ],
  sumar: [],
  notas: [
    NOTA_DE_ALCANCE,
    'Clasificación sugerida según la sección 21 de la NIIF para las PYMES (obligación: se provisiona; posible: solo se revela); confírmela con su contador, que puede cambiarla en la configuración.',
    'Sin el permiso de ver montos, el reporte sale sin cifras. Las cuotas del IGSS son las que se habrían pagado con las tasas vigentes.',
    'Pendiente: las cuadrillas de contratista (posible intermediario y jornadas sin repartir) llegan con las cuadrillas; los extranjeros sin permiso de trabajo llegan cuando Planilla guarde ese permiso.',
    'La empresa no admite menores de 18 años (P-13); por eso no hay avisos de menores.',
    'Los retiros de efectivo abiertos que pasaron el plazo (planilla.retiros.dias_para_aviso) salen solo con el permiso de ver pagos.',
  ],
  leer: async (fuentes, operador, filtro) => ({
    filas: await leerContingencia(fuentes, operador, filtro),
    notas: notasDeReserva(filtro.verEmbargos),
  }),
};
