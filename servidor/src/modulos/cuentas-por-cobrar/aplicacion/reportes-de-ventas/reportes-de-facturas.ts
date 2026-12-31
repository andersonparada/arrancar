import { armarFacturasElectronicas } from '../../dominio/reportes-de-ventas/facturas-electronicas.js';
import type { ConsultasDeFacturasParaReportes } from '../puertos/puertos-de-reportes-de-facturas.js';
import type { DefinicionDeReporte } from './definicion-de-reporte.js';

/** Con Factura electrónica apagada no existe. No depende de ninguna función de Ventas: no se apaga con ellas. */
export const reportesDeFacturas = (facturas: ConsultasDeFacturasParaReportes): DefinicionDeReporte[] => [
  {
    ruta: 'facturas-electronicas',
    titulo: 'Facturas certificadas y anuladas',
    periodo: 'rango',
    requiereModulo: 'facturacion-fel',
    armar: async ({ solicitud: { cajaId, usuarioId }, rango }) => {
      const filtro = { ...rango, cajaId, usuarioId };
      return armarFacturasElectronicas({
        certificaciones: await facturas.certificaciones(filtro),
        anulaciones: await facturas.anulaciones(filtro),
      });
    },
  },
];
