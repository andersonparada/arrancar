import type { RepositorioDeRespaldos, VecinosDelRespaldo } from '../aplicacion/puertos/puertos-de-respaldo.js';

/** Sin recibos con factura: las pruebas de bajas de documentos no tocan el respaldo. */
export const respaldosEnMemoria = (): {
  respaldos: RepositorioDeRespaldos;
  vecinosDelRespaldo: VecinosDelRespaldo;
} => ({
  respaldos: { lineas: async () => [], enlazar: async () => {}, liberar: async () => {}, fijarRebajas: async () => {} },
  vecinosDelRespaldo: {
    exigirCostoLibre: async () => {},
    rebajarInventario: async () => null,
    deshacerRebajas: async () => {},
  },
});
