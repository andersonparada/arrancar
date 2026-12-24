/** Los eventos de Inventarios y Cultivos que usan las pruebas de los recálculos (CT-ORI-m, H11). */
import { deInventarios, renglon } from './escenario-de-hechos-de-inventarios.soporte.js';
import { eventoRegistrado } from './escenario-de-hechos.soporte.js';

const DESTINO = {
  ...{ destino: 'consumo_interno', conceptoDeGastoId: 'concepto-1', localidadId: null, departamentoId: null },
  ...{ activoFijoId: null },
};

export const consumo = (documentoId = 'salida-1', fecha = '2026-03-12') =>
  deInventarios('salida_registrada', { documentoId, fecha, ...DESTINO, renglones: [renglon()] });

export const salidaEnEvento = (documentoId: string, fecha: string) => ({
  ...{ movimientoId: 'mov-salida', documentoId, clase: 'salida_por_consumo', fecha, ...DESTINO },
  ...{ tipoDeInventario: 'mercaderia', causa: null, conSoporte: null, moduloDeOrigen: null },
});

export const recalculo = (diferenciaCentavos: number, fecha = '2026-03-20', documentoId = 'salida-1') =>
  deInventarios('costo_recalculado', {
    ...{ documentoId: 'causa-1', fecha, causa: 'costo_adicional', repartos: [] },
    diferencias: [{ ...salidaEnEvento(documentoId, fecha), diferenciaCentavos, residuoCentavos: 0 }],
  });

export const flete = (montoCentavos: number) => fleteDe({ ...salidaEnEvento('salida-1', '2026-03-12'), montoCentavos });

export const fleteDe = (porSalida: { montoCentavos: number; [campo: string]: unknown }, fecha = '2026-03-25') =>
  deInventarios('costo_ajustado', {
    ...{ documentoId: 'flete-1', clase: 'costo_adicional', fecha, documentoDeCompraId: null, moduloDeOrigen: null },
    renglones: [renglon({ lineaEnPuente: true })],
    repartos: [
      {
        ...{ movimientoDeEntradaId: 'entrada-1', tipoDeInventario: 'mercaderia' },
        ...{ absorbidoCentavos: 0, aResultadosCentavos: porSalida.montoCentavos },
        porSalida: [porSalida],
      },
    ],
  });

export const insumoRecalculado = (diferenciaCentavos: number) =>
  eventoRegistrado(
    'cultivos.insumos_recalculados',
    {
      ...{ empresaId: 'e', fecha: '2026-03-28' },
      renglones: [
        {
          ...{ aplicacionId: 'aplicacion-1', fecha: '2026-03-28', localidadId: 'loc-1', cicloId: 'ciclo-1' },
          ...{ cultivoId: 'maiz', claseDeCiclo: 'anual', aBolsa: false, tratamiento: 'en_proceso' },
          ...{ contrapartida: 'variacion', documentoDeCostoId: 'flete-1', diferenciaCentavos },
          tipoDeInventario: 'mercaderia',
        },
      ],
    },
    2,
  );
