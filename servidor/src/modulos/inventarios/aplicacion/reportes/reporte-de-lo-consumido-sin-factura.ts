import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import { cantidadesPorGrupo, type Grupos } from '../../dominio/consumo-sin-factura.js';
import type { VistaDelKardex } from '../dto/documento.dto.js';
import type { CasoDeReporte } from './dependencias-de-reportes.js';
import { textoDeCantidad, textoDeDinero } from './formatos-de-reporte.js';
import type { DependenciasDeLoSinFactura, LoSinFactura } from './puertos-de-lo-sin-factura.js';
import { repartirLoSinFactura, type LineaConMonto } from './reparto-de-lo-sin-factura.js';
import {
  avisosSegunLaVista,
  columnaDe,
  columnaSensible,
  filaDe,
  filaDeTotales,
  type FilaDeReporte,
  type ReporteDto,
} from './reporte.js';

export interface FiltrosDeAnio {
  anio: number;
}

const COLUMNAS = [
  columnaDe('proveedor', 'Proveedor', 'texto'),
  columnaDe('entrada', 'Entrada', 'entero'),
  columnaDe('articulo', 'Artículo', 'texto'),
  columnaDe('unidad', 'Unidad', 'texto'),
  columnaDe('cantidadConsumida', 'Vendido o gastado', 'cantidad'),
  columnaSensible('consumido', 'Vendido o gastado (Q)', 'dinero'),
  columnaDe('cantidadEnProceso', 'En proceso', 'cantidad'),
  columnaSensible('enProceso', 'En proceso (Q)', 'dinero'),
  columnaDe('cantidadEnBodega', 'En bodega', 'cantidad'),
  columnaSensible('enBodega', 'En bodega (Q)', 'dinero'),
];

const AVISO_DE_LO_EN_RIESGO =
  'Lo vendido o gastado sin factura es lo que arriesga la deducción del ISR: pida esas facturas. No se ajusta nada solo.';

const CEROS: Grupos<bigint> = { enBodega: 0n, enProceso: 0n, consumido: 0n };

const montos = (g: Grupos<bigint>) => ({
  consumido: textoDeDinero(g.consumido),
  enProceso: textoDeDinero(g.enProceso),
  enBodega: textoDeDinero(g.enBodega),
});

function filaDeLaLinea(linea: LineaConMonto, grupos: Grupos<bigint>): FilaDeReporte {
  const cantidades = cantidadesPorGrupo(linea.cantidad, grupos);
  return filaDe({
    ...{ proveedor: linea.proveedorNombre, entrada: linea.numero },
    ...{ articulo: linea.articuloNombre, unidad: linea.unidadNombre },
    cantidadConsumida: textoDeCantidad(cantidades.consumido),
    cantidadEnProceso: textoDeCantidad(cantidades.enProceso),
    cantidadEnBodega: textoDeCantidad(cantidades.enBodega),
    ...montos(grupos),
  });
}

function filasDe(lineas: readonly LineaConMonto[], repartos: ReadonlyMap<string, Grupos<bigint>>): FilaDeReporte[] {
  if (lineas.length === 0) return [];
  const gruposDe = (l: LineaConMonto) => repartos.get(l.movimientoId) ?? CEROS;
  const total = lineas.map(gruposDe).reduce((a, b) => ({
    enBodega: a.enBodega + b.enBodega,
    enProceso: a.enProceso + b.enProceso,
    consumido: a.consumido + b.consumido,
  }));
  return [
    ...lineas.map((linea) => filaDeLaLinea(linea, gruposDe(linea))),
    filaDeTotales({ proveedor: 'Total', ...montos(total) }),
  ];
}

const conMonto = (linea: LoSinFactura): linea is LineaConMonto => linea.movimientoId !== null && linea.monto > 0n;

/**
 * Consumido sin factura al 31 de diciembre (ME-LLEGO §9 y §11, caso 22): lo que no tiene factura, en tres grupos según
 * dónde estaba ese día. Se reparte como lo haría una factura que llegara después.
 */
export class ReporteDeLoConsumidoSinFactura implements CasoDeReporte<FiltrosDeAnio> {
  constructor(private readonly dependencias: DependenciasDeLoSinFactura) {}

  ejecutar(operador: Operador, { anio }: FiltrosDeAnio, vista: VistaDelKardex): Promise<ReporteDto> {
    const { unidadDeTrabajo, sinFactura, reloj } = this.dependencias;
    const corte = `${anio}-12-31`;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const lineas = (await sinFactura.alCorte(corte)).filter(conMonto);
      const repartos = await repartirLoSinFactura(this.dependencias, operador, { lineas, corte });
      const aunNoTermina = corte > (await reloj.hoy(operador));
      return {
        clave: 'consumido-sin-factura',
        titulo: 'Consumido sin factura al 31 de diciembre',
        encabezado: [{ etiqueta: 'Al', valor: `31/12/${anio}` }],
        avisos: avisosSegunLaVista(vista, [
          ...(aunNoTermina ? ['El año todavía no termina: es lo que hay hasta hoy.'] : []),
          AVISO_DE_LO_EN_RIESGO,
        ]),
        columnas: COLUMNAS,
        filas: filasDe(lineas, repartos),
        firmas: [],
      };
    });
  }
}
