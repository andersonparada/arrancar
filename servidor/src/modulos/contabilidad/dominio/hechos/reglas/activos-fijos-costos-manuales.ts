import type { HallazgoDeSalida } from '../../../../core/contratos/activos-fijos-puente.contratos.js';
import type { LineaPlanificada, PartidaPlanificada } from '../plan-de-hecho.js';
import { origenDeLaClasificacion } from './activos-fijos-clasificacion.js';
import { contrario, enElLado, type Lado } from './activos-fijos-gasto.js';
import { glosaDe } from './glosas.js';

/** La cuenta de donde salió un costo sin factura en el libro: el enlace de su procedencia. */
export function lineaDeContrapartida(contrapartida: string, lado: Lado, monto: number): LineaPlanificada {
  const linea: LineaPlanificada = {
    rol: 'costos_manuales_de_activos',
    llave: contrapartida,
    soloLlavePropia: true,
    ...enElLado(lado, monto),
  };
  // Lo donado es ingreso: sin cuenta propia va a otros ingresos.
  return contrapartida === 'donacion_recibida' ? { ...linea, alternativa: { rol: 'otros_ingresos' } } : linea;
}

interface CostoManualDeControl {
  clave: string;
  fecha: string;
  monto: number;
  contrapartida: string;
  concepto: string | null;
  vuelta: HallazgoDeSalida;
  /** Desde la versión 3 de los eventos, salvo al pasar de obra. */
  fechaDelCosto?: string;
}

/** Un costo manual de un bien de control es gasto: Debe el concepto, Haber de donde salió. */
export function partidaDeManualDeControl(costo: CostoManualDeControl): PartidaPlanificada {
  const { clave, fecha, monto, contrapartida, concepto, vuelta, fechaDelCosto } = costo;
  const abono = lineaDeContrapartida(contrapartida, 'haber', monto);
  return {
    fechaDelHecho: fecha,
    glosa: glosaDe('Costo de un bien de control'),
    origen: origenDeLaClasificacion(clave),
    lineas: [
      { rol: 'gasto_por_concepto', llave: concepto, ...enElLado('debe', monto) },
      fechaDelCosto ? { ...abono, costoConFecha: { fechaDelCosto } } : abono,
    ],
    salidaDePuente: { clave, vuelta },
  };
}

/** Deshace la partida de un costo manual de un bien de control. */
export function vueltaDeManualDeControl(
  costo: Pick<CostoManualDeControl, 'clave' | 'fecha' | 'monto' | 'contrapartida'> & { salida: HallazgoDeSalida },
): PartidaPlanificada {
  const { clave, fecha, monto, contrapartida, salida } = costo;
  const origen = origenDeLaClasificacion(clave);
  return {
    fechaDelHecho: fecha,
    glosa: glosaDe('Costo de un bien de control anulado'),
    origen,
    lineas: [],
    inversaDe: {
      origen,
      salida,
      clave,
      compra: null,
      decideLaFecha: false,
      lado: 'debe',
      // Si quedó antes del inicio, la apertura lo trae: su vuelta va contra la transitoria.
      sinPartida: [
        lineaDeContrapartida(contrapartida, 'debe', monto),
        { rol: 'apertura_por_regularizar', ...enElLado(contrario('debe'), monto) },
      ],
    },
  };
}
