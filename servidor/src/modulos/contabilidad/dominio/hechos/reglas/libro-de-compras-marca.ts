import type { DatosDeCambioDeMarca } from '../../../../core/contratos/libro-de-compras-inventario.contratos.js';
import {
  datosDelEvento,
  type ContextoDeReglas,
  type EventoParaRegla,
  type LineaPlanificada,
  type PartidaPlanificada,
  type PlanDeHecho,
  type ReglaDeHecho,
} from '../plan-de-hecho.js';
import { glosaDe } from './glosas.js';
import { esDeEjercicioCerrado } from './libro-de-compras-lineas.js';
import { RECURSO_DE_DOCUMENTOS_DE_COMPRA } from './libro-de-compras-registrado.js';

const EVENTO = 'libro-de-compras.marca_de_inventario_cambiada';

type CuentaDelGasto = Pick<LineaPlanificada, 'rol' | 'llave'>;
type Lado = 'debe' | 'haber';
type Partida = Pick<PartidaPlanificada, 'lineas' | 'segunElOrigen'>;

const enLado = (lado: Lado, monto: number) => (lado === 'debe' ? { debe: monto, haber: 0 } : { debe: 0, haber: monto });

/** El gasto de la línea, separando el IVA no acreditable a su cuenta como lo hizo la compra. */
function lineasDelGasto(
  datos: DatosDeCambioDeMarca,
  { lado, gasto }: { lado: Lado; gasto: CuentaDelGasto },
): LineaPlanificada[] {
  const { costoCentavos, ivaNoAcreditableCentavos } = datos;
  return [
    { ...gasto, ...enLado(lado, costoCentavos - ivaNoAcreditableCentavos) },
    { rol: 'iva_no_acreditable', ...enLado(lado, ivaNoAcreditableCentavos), alternativa: gasto },
  ];
}

const lineaDelPuente = (lado: Lado, monto: number): LineaPlanificada => ({
  rol: 'puente_compras_de_inventario',
  ...enLado(lado, monto),
});

/** La cuenta que tocó al registrarse: en una nota sobre una factura de un ejercicio cerrado, otros ingresos. */
function cuentaDelGasto(datos: DatosDeCambioDeMarca, contexto: ContextoDeReglas): CuentaDelGasto {
  const cerrado = datos.esNotaDeCredito && esDeEjercicioCerrado(datos.emisionDeLaFacturaAfectada, contexto);
  return cerrado ? { rol: 'otros_ingresos' } : { rol: 'gasto_por_concepto', llave: datos.conceptoId };
}

/** Desde el puente la línea queda como la de una compra que nunca se marcó; no depende de cuándo fue la compra. */
function desdeElPuente(datos: DatosDeCambioDeMarca, gasto: CuentaDelGasto): Partida {
  const lado: Lado = datos.esNotaDeCredito ? 'haber' : 'debe';
  const contrario: Lado = datos.esNotaDeCredito ? 'debe' : 'haber';
  return { lineas: [...lineasDelGasto(datos, { lado, gasto }), lineaDelPuente(contrario, datos.costoCentavos)] };
}

/**
 * Hacia el puente se saca del gasto lo que se había cargado: si eso fue en un ejercicio anterior, va a otros ingresos, y
 * si lo recogió la apertura, a la transitoria (regla A/B/C). Si antes se había quitado la marca, se compara con ese
 * cambio y no con la compra. En una nota de crédito, al revés.
 */
function haciaElPuente(datos: DatosDeCambioDeMarca, gasto: CuentaDelGasto): Partida {
  const { costoCentavos: monto, documentoId, lineaId } = datos;
  if (datos.esNotaDeCredito)
    return { lineas: [...lineasDelGasto(datos, { lado: 'debe', gasto }), lineaDelPuente('haber', monto)] };
  return {
    lineas: [lineaDelPuente('debe', monto), ...lineasDelGasto(datos, { lado: 'haber', gasto })],
    segunElOrigen: {
      origen: { modulo: RECURSO_DE_DOCUMENTOS_DE_COMPRA, documentoId },
      cambioPrevio: { evento: EVENTO, llave: 'lineaId', valor: lineaId },
      ejercicioAnterior: [{ rol: 'otros_ingresos', ...enLado('haber', monto) }],
      recogidoPorLaApertura: [{ rol: 'apertura_por_regularizar', ...enLado('haber', monto) }],
    },
  };
}

/** Inventarios quitó o volvió a poner la marca a una línea: su costo se reclasifica entre el gasto y el puente. */
export class ReglaDeMarcaDeInventarioCambiada implements ReglaDeHecho {
  readonly nombres = [EVENTO] as const;

  planear(evento: EventoParaRegla, contexto: ContextoDeReglas): PlanDeHecho {
    const datos = datosDelEvento<DatosDeCambioDeMarca>(evento);
    if (datos.costoCentavos <= 0) return { tipo: 'sin_partida', fechaDelHecho: datos.fecha };
    const gasto = cuentaDelGasto(datos, contexto);
    return {
      tipo: 'partida',
      partida: {
        fechaDelHecho: datos.fecha,
        glosa: glosaDe(datos.haciaElPuente ? 'Compra pasada a inventario' : 'Compra sacada de inventario'),
        origen: { modulo: RECURSO_DE_DOCUMENTOS_DE_COMPRA, documentoId: datos.documentoId },
        accesoria: true,
        ...(datos.haciaElPuente ? haciaElPuente(datos, gasto) : desdeElPuente(datos, gasto)),
      },
    };
  }
}
