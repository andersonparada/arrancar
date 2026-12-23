import type { Castigos } from '../../servicios/tipos-de-reportes-de-cartera';
import { cifra, dinero, fecha, filasDe, NOMBRES_DE_CLASE, texto, type TablaDeCartera } from './tabla-de-cartera';
import { avisoDeExcluido } from './avisos-de-cartera';
import { lineaDelPeriodo } from './linea-del-periodo';

export const NOMBRES_DE_CAUSA: Record<string, string> = {
  gestion_agotada: 'Gestión de cobro agotada',
  cobro_judicial: 'Cobro judicial',
  prescripcion: 'Prescripción',
  insolvencia: 'Insolvencia',
  otra: 'Otra',
};

export const NOMBRES_DE_REGIMEN: Record<string, string> = {
  utilidades: 'Sobre las utilidades',
  opcional_simplificado: 'Opcional simplificado',
  exento: 'Exento',
  no_aplica: 'No aplica',
  sin_datos: 'Sin registrar',
};

const COLUMNAS_DE_CASTIGOS = [
  texto('cliente', 'Cliente'),
  texto('tipo', 'Tipo'),
  texto('numero', 'Castigo'),
  fecha('fecha', 'Fecha'),
  texto('clase', 'Clase'),
  texto('documento', 'Documento'),
  texto('causa', 'Causa'),
  texto('regimen', 'Régimen de ISR'),
  dinero('monto', 'Monto'),
  texto('motivo', 'Motivo'),
  texto('respaldo', 'Respaldo'),
  fecha('anulado', 'Anulado el'),
];

const celdasDeCastigo = (fila: Castigos['filas'][number]) => ({
  cliente: fila.clienteNombre,
  tipo: fila.tipo === 'castigo' ? 'Castigo' : 'Recuperación',
  numero: fila.numero,
  fecha: fila.fecha,
  clase: NOMBRES_DE_CLASE[fila.clase],
  documento: fila.documento,
  causa: NOMBRES_DE_CAUSA[fila.causa] ?? fila.causa,
  regimen: NOMBRES_DE_REGIMEN[fila.regimenIsr] ?? fila.regimenIsr,
  monto: fila.monto,
  motivo: fila.motivo,
  respaldo: fila.respaldo,
  anulado: fila.fechaDeAnulacion,
});

export function tablaDeCastigos(reporte: Castigos): TablaDeCartera {
  const { filas, totales, excluido, filtros, notas } = reporte;
  const fuera = excluido
    ? [
        avisoDeExcluido(
          `${cifra('', excluido.castigado).valor} castigados y ${cifra('', excluido.recuperado).valor} recuperados`,
        ),
      ]
    : [];
  return {
    lineas: [lineaDelPeriodo(reporte), filtros],
    avisos: [...fuera, ...notas],
    totales: [cifra('Castigado', totales.castigado, true), cifra('Recuperado', totales.recuperado)],
    columnas: COLUMNAS_DE_CASTIGOS,
    secciones: [{ titulo: null, filas: filasDe(filas, celdasDeCastigo) }],
    resumenes: [],
  };
}
