import { montoParaElPdf } from '../../../core/impresion/pdf/monto-del-pdf.js';
import type { CausaDeFin } from '../../dominio/datos-de-relacion.js';
import type { ClaseDeTrabajo } from '../../dominio/datos-de-puesto.js';
import type {
  Certificado,
  DatosParaElCertificado,
  FilaDelCertificado,
  PedidoDelCertificado,
} from '../dto/certificado.dto.js';

const LARGO_DE_LINEA = 90;

const CLASE: Record<ClaseDeTrabajo, string> = {
  manual: 'Trabajo manual',
  intelectual: 'Trabajo intelectual',
  domestico: 'Trabajo doméstico',
};

const CAUSA: Record<CausaDeFin, string> = {
  renuncia: 'Renuncia del trabajador',
  despido_justificado: 'Despido con causa justificada',
  despido_injustificado: 'Despido sin causa justificada',
  despido_indirecto:
    'Terminación por decisión del trabajador, que invocó causa imputable al patrono (CT arts. 79 y 80)',
  mutuo_acuerdo: 'Mutuo acuerdo',
  fin_de_plazo_u_obra: 'Vencimiento del plazo o terminación de la obra',
  fallecimiento: 'Fallecimiento',
  otra: 'Otra causa',
};

const NOTA =
  'Certificado que la empresa extiende al terminar la relación de trabajo, a petición del trabajador (Código de Trabajo, art. 87).';

const quetzales = (centavos: number): string => `Q ${montoParaElPdf(centavos)}`;

/** Parte una palabra más larga que la línea en trozos que sí caben. */
const trozosDe = (palabra: string, largo: number): string[] => palabra.match(new RegExp(`.{1,${largo}}`, 'gu')) ?? [];

/** Parte un texto libre en líneas que caben en la hoja, sin cortar palabras (salvo una más larga que la línea). */
export function partirEnLineas(texto: string, largo = LARGO_DE_LINEA): string[] {
  const lineas: string[] = [];
  let actual = '';
  const trozos = texto.split(/\s+/).flatMap((palabra) => trozosDe(palabra, largo));
  for (const trozo of trozos) {
    if (actual !== '' && actual.length + 1 + trozo.length > largo) {
      lineas.push(actual);
      actual = trozo;
    } else {
      actual = actual === '' ? trozo : `${actual} ${trozo}`;
    }
  }
  return actual === '' ? lineas : [...lineas, actual];
}

/** Las fechas de la relación: la entrada, y la antigüedad reconocida si es anterior (una relación anterior de la cadena). */
function filasDeLasFechas(datos: DatosParaElCertificado): FilaDelCertificado[] {
  const entrada: FilaDelCertificado[] = [{ rotulo: 'Fecha de entrada', valor: datos.fechaDeInicio }];
  if (datos.antiguedadDesde < datos.fechaDeInicio) {
    entrada.push({ rotulo: 'Antigüedad reconocida desde', valor: datos.antiguedadDesde });
  }
  return [...entrada, { rotulo: 'Fecha de salida', valor: datos.fechaDeFin ?? '' }];
}

/** El salario ordinario y el extraordinario del último período de pago (art. 87 inciso c); sin pago en el sistema, no se inventa. */
function filasDelSalario(datos: DatosParaElCertificado): FilaDelCertificado[] {
  const periodo = datos.ultimoPeriodo;
  if (periodo === null) {
    return [{ rotulo: 'Salario del último período de pago', valor: 'Sin pagos registrados en el sistema' }];
  }
  return [
    { rotulo: 'Último período de pago', valor: `${periodo.desde} al ${periodo.hasta}` },
    { rotulo: 'Salario ordinario', valor: quetzales(periodo.ordinario) },
    { rotulo: 'Salario extraordinario', valor: quetzales(periodo.extraordinario) },
  ];
}

/** Un texto que el trabajador pidió que conste; vacío o en blanco, no consta. */
function pedidoDeTexto(rotulo: string, texto: string | undefined): Certificado['pedidos'] {
  const limpio = texto?.trim() ?? '';
  return limpio === '' ? [] : [{ rotulo, lineas: partirEnLineas(limpio) }];
}

/** Eficiencia, conducta y causa de la terminación: solo si el trabajador las pidió. */
function pedidosDe(datos: DatosParaElCertificado, pedido: PedidoDelCertificado): Certificado['pedidos'] {
  const causa =
    pedido.causa === true && datos.causaDeFin !== null
      ? [{ rotulo: 'Causa de la terminación', lineas: [CAUSA[datos.causaDeFin]] }]
      : [];
  return [...pedidoDeTexto('Eficiencia', pedido.eficiencia), ...pedidoDeTexto('Conducta', pedido.conducta), ...causa];
}

/**
 * Lo que dice el certificado de trabajo (CT art. 87): fecha de entrada y de salida, clase de trabajo y salario ordinario
 * y extraordinario del último período de pago; la eficiencia, la conducta y la causa solo si el trabajador las pide.
 * Función pura; no lleva cláusulas de renuncia ni «nada se me adeuda».
 */
export function armarCertificado(datos: DatosParaElCertificado, pedido: PedidoDelCertificado): Certificado {
  return {
    filas: [
      { rotulo: 'Trabajador', valor: `${datos.trabajador.nombre} (${datos.trabajador.codigo})` },
      ...filasDeLasFechas(datos),
      { rotulo: 'Clase de trabajo', valor: `${CLASE[datos.claseDeTrabajo]}: ${datos.nombreDelPuesto}` },
      ...filasDelSalario(datos),
    ],
    pedidos: pedidosDe(datos, pedido),
    nota: NOTA,
  };
}
