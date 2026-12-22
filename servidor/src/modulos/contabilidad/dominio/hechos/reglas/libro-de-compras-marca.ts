import type { DatosDeCambioDeMarca } from '../../../../core/contratos/libro-de-compras-inventario.contratos.js';
import {
  datosDelEvento,
  type EventoParaRegla,
  type LineaPlanificada,
  type PartidaPlanificada,
  type PlanDeHecho,
  type ReglaDeHecho,
} from '../plan-de-hecho.js';
import { glosaDe } from './glosas.js';
import { RECURSO_DE_DOCUMENTOS_DE_COMPRA } from './libro-de-compras-registrado.js';

/** El gasto de la línea, separando el IVA no acreditable a su cuenta como lo hizo la compra. */
function lineasDelGasto(datos: DatosDeCambioDeMarca, lado: 'debe' | 'haber'): LineaPlanificada[] {
  const { conceptoId, costoCentavos, ivaNoAcreditableCentavos } = datos;
  const gasto = { rol: 'gasto_por_concepto' as const, llave: conceptoId };
  const enLado = (monto: number) => (lado === 'debe' ? { debe: monto, haber: 0 } : { debe: 0, haber: monto });
  return [
    { ...gasto, ...enLado(costoCentavos - ivaNoAcreditableCentavos) },
    { rol: 'iva_no_acreditable', ...enLado(ivaNoAcreditableCentavos), alternativa: gasto },
  ];
}

const lineaDelPuente = (monto: { debe: number; haber: number }): LineaPlanificada => ({
  rol: 'puente_compras_de_inventario',
  ...monto,
});

/** Desde el puente: el gasto nunca se había reconocido, así que no depende del ejercicio de la compra. */
function desdeElPuente(datos: DatosDeCambioDeMarca): Pick<PartidaPlanificada, 'lineas' | 'segunElOrigen'> {
  const { costoCentavos: monto, esNotaDeCredito } = datos;
  const gasto: LineaPlanificada = {
    rol: 'gasto_por_concepto',
    llave: datos.conceptoId,
    debe: esNotaDeCredito ? 0 : monto,
    haber: esNotaDeCredito ? monto : 0,
  };
  return { lineas: [gasto, lineaDelPuente({ debe: gasto.haber, haber: gasto.debe })] };
}

/**
 * Hacia el puente se saca del gasto lo que la compra ya había llevado: si eso fue en un ejercicio anterior, va a otros
 * ingresos, y si lo recogió la apertura, a la transitoria (regla A/B/C). En una nota de crédito, al revés.
 */
function haciaElPuente(datos: DatosDeCambioDeMarca): Pick<PartidaPlanificada, 'lineas' | 'segunElOrigen'> {
  const { costoCentavos: monto, documentoId } = datos;
  if (datos.esNotaDeCredito)
    return { lineas: [...lineasDelGasto(datos, 'debe'), lineaDelPuente({ debe: 0, haber: monto })] };
  return {
    lineas: [lineaDelPuente({ debe: monto, haber: 0 }), ...lineasDelGasto(datos, 'haber')],
    segunElOrigen: {
      origen: { modulo: RECURSO_DE_DOCUMENTOS_DE_COMPRA, documentoId },
      ejercicioAnterior: [{ rol: 'otros_ingresos', debe: 0, haber: monto }],
      recogidoPorLaApertura: [{ rol: 'apertura_por_regularizar', debe: 0, haber: monto }],
    },
  };
}

/** Inventarios quitó o volvió a poner la marca a una línea: su costo se reclasifica entre el gasto y el puente. */
export class ReglaDeMarcaDeInventarioCambiada implements ReglaDeHecho {
  readonly nombres = ['libro-de-compras.marca_de_inventario_cambiada'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<DatosDeCambioDeMarca>(evento);
    if (datos.costoCentavos <= 0) return { tipo: 'sin_partida', fechaDelHecho: datos.fecha };
    return {
      tipo: 'partida',
      partida: {
        fechaDelHecho: datos.fecha,
        glosa: glosaDe(datos.haciaElPuente ? 'Compra pasada a inventario' : 'Compra sacada de inventario'),
        origen: { modulo: RECURSO_DE_DOCUMENTOS_DE_COMPRA, documentoId: datos.documentoId },
        accesoria: true,
        ...(datos.haciaElPuente ? haciaElPuente(datos) : desdeElPuente(datos)),
      },
    };
  }
}
