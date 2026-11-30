import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import { ETIQUETA_DE_DESTINO, etiquetaDe } from '../../dominio/etiquetas-de-reportes.js';
import type { VistaDelKardex } from '../dto/documento.dto.js';
import type { CasoDeReporte, DependenciasDeReportes } from './dependencias-de-reportes.js';
import { textoDeDinero } from './formatos-de-reporte.js';
import type { ConsumoPorDestino, FiltrosDePeriodo } from './puertos-de-reportes.js';
import {
  avisosSegunLaVista,
  columnaDe,
  columnaSensible,
  filaDe,
  filaDeTotales,
  reporteSegunLaVista,
  type FilaDeReporte,
  type ReporteDto,
} from './reporte.js';

type Dependencias = Pick<DependenciasDeReportes, 'unidadDeTrabajo' | 'consumos'>;

const COLUMNAS = [
  columnaDe('concepto', 'Concepto de gasto', 'texto'),
  columnaDe('localidad', 'Localidad', 'texto'),
  columnaDe('departamento', 'Departamento', 'texto'),
  columnaDe('documentos', 'Documentos', 'entero'),
  columnaDe('renglones', 'Renglones', 'entero'),
  columnaSensible('costo', 'Costo', 'dinero'),
];

const SIN_DATO = '(sin indicar)';

const filaDelConsumo = (consumo: ConsumoPorDestino): FilaDeReporte =>
  filaDe(
    {
      concepto: consumo.conceptoNombre ?? SIN_DATO,
      localidad: consumo.localidadNombre ?? SIN_DATO,
      departamento: consumo.departamentoNombre ?? SIN_DATO,
      documentos: consumo.documentos,
      renglones: consumo.renglones,
      costo: textoDeDinero(consumo.costo),
    },
    etiquetaDe(ETIQUETA_DE_DESTINO, consumo.destino),
  );

/** Las filas por destino, cada destino con su total. */
function filasDe(consumos: readonly ConsumoPorDestino[]): FilaDeReporte[] {
  const porDestino = new Map<string, ConsumoPorDestino[]>();
  for (const consumo of consumos)
    porDestino.set(consumo.destino, [...(porDestino.get(consumo.destino) ?? []), consumo]);
  return [...porDestino].flatMap(([destino, delDestino]) => {
    const grupo = etiquetaDe(ETIQUETA_DE_DESTINO, destino);
    const costo = delDestino.reduce((suma, consumo) => suma + consumo.costo, 0n);
    return [
      ...delDestino.map(filaDelConsumo),
      filaDeTotales({ concepto: `Total ${grupo.toLowerCase()}`, costo: textoDeDinero(costo) }, grupo),
    ];
  });
}

/**
 * Consumos por destino (§13): lo que salió por consumo en el período, por destino, concepto de gasto, localidad y
 * departamento, con su costo. El activo fijo de las salidas a obra o mantenimiento se suma con la integración con
 * Activos fijos (INV-AF): hoy sus destinos van como destino, sin el nombre del activo.
 */
export class ReporteDeConsumosPorDestino implements CasoDeReporte<FiltrosDePeriodo> {
  constructor(private readonly dependencias: Dependencias) {}

  ejecutar(operador: Operador, filtros: FiltrosDePeriodo, vista: VistaDelKardex): Promise<ReporteDto> {
    const { unidadDeTrabajo, consumos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () =>
      reporteSegunLaVista(
        {
          clave: 'consumos-por-destino',
          titulo: 'Consumos por destino',
          encabezado: [{ etiqueta: 'Período', valor: `${filtros.desde} al ${filtros.hasta}` }],
          avisos: avisosSegunLaVista(vista),
          columnas: COLUMNAS,
          filas: filasDe(await consumos.consumosPorDestino(filtros)),
          firmas: [],
        },
        vista,
      ),
    );
  }
}
