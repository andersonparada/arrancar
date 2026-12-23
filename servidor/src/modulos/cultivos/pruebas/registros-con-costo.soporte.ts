/** Filas mínimas de los registros con costo de Cultivos, para probar las funciones de CU-9d sin pasar por la aplicación. */
import { randomUUID } from 'node:crypto';
import type pg from 'pg';

let conexion: pg.Client;
let empresa: string;

/** La conexión (con los disparadores y las llaves apagados) y la empresa de las filas que se insertan. */
export function usarRegistrosDe(conexionDeLaPrueba: pg.Client, empresaId: string): void {
  conexion = conexionDeLaPrueba;
  empresa = empresaId;
}

export type Fila = Record<string, unknown>;

export async function insertar(tabla: string, fila: Fila): Promise<string> {
  const id = randomUUID();
  const completa: Fila = tabla === 'empresas.cargas_iniciales' ? fila : { id, empresa_id: empresa, ...fila };
  const columnas = Object.keys(completa);
  const marcas = columnas.map((_, i) => `$${i + 1}`).join(', ');
  await conexion.query(`insert into ${tabla} (${columnas.join(', ')}) values (${marcas})`, Object.values(completa));
  return id;
}

const numerada = () => ({ anio: 2027, numero: Math.floor(Math.random() * 1_000_000) + 1 });
export const lugar = () => ({ localidad_id: randomUUID() });
export const anulada = () => ({
  estado: 'anulada',
  fecha_de_anulacion: '2027-02-05',
  anulado_en: new Date(),
  anulado_por: randomUUID(),
  motivo_de_anulacion: 'Prueba',
});

export const labor = (fecha: string, cambios: Fila = {}) =>
  insertar('cultivos.labores', {
    ...numerada(),
    ...lugar(),
    ciclo_id: randomUUID(),
    fecha,
    tipo_de_labor_id: randomUUID(),
    rubro_id: randomUUID(),
    jornales: 1,
    tarifa: 800,
    costo_de_jornales: 800,
    ...cambios,
  });

export const aplicacion = (fecha: string) =>
  insertar('cultivos.aplicaciones', {
    ...numerada(),
    ...lugar(),
    ciclo_id: randomUUID(),
    fecha,
    bodega_id: randomUUID(),
    documento_de_inventario_id: randomUUID(),
    rubro_id: randomUUID(),
    costo_total: 0,
  });

export const asignacion = (
  origen: 'compra' | 'pago' | 'renta',
  fechas: { fecha: string; delOrigen: string; mes?: string },
  cambios: Fila = {},
) => {
  const propias = {
    compra: {
      origen: 'linea_de_compra',
      linea_de_documento_id: randomUUID(),
      documento_de_compra_id: randomUUID(),
      concepto_de_gasto_id: randomUUID(),
    },
    pago: {
      origen: 'movimiento_bancario',
      movimiento_bancario_id: randomUUID(),
      concepto_bancario_id: randomUUID(),
    },
    renta: {
      origen: 'renta_en_especie',
      contrato_id: randomUUID(),
      mes: fechas.mes ?? `${fechas.delOrigen.slice(0, 7)}-01`,
      cantidad: 1,
      articulo_id: randomUUID(),
      valor_unitario: 100,
      forma_de_renta: 'especie_cantidad',
      periodicidad: 'mensual',
      unidad: 'quintal',
    },
  }[origen];
  return insertar('cultivos.asignaciones', {
    ...numerada(),
    ...lugar(),
    fecha: fechas.fecha,
    fecha_del_origen: fechas.delOrigen,
    rubro_id: randomUUID(),
    monto: 100,
    ...propias,
    ...cambios,
  });
};

let correlativoDeCiclo = 0;

export const ciclo = (cambios: Fila = {}) =>
  insertar('cultivos.ciclos', {
    codigo: `R-${(correlativoDeCiclo += 1)}`,
    nombre: 'Revisión',
    ...lugar(),
    clase: 'anual',
    cultivo_id: randomUUID(),
    fecha_de_siembra_planeada: '2026-11-01',
    ...cambios,
  });

export const cargo = (fecha: string) =>
  insertar('cultivos.cargos_por_depreciacion', {
    ...lugar(),
    activo_fijo_id: randomUUID(),
    mes: `${fecha.slice(0, 7)}-01`,
    fecha,
    rubro_id: randomUUID(),
    monto: 100,
    forma: 'manual',
  });

export const reparto = (fecha: string) =>
  insertar('cultivos.repartos', {
    ...lugar(),
    mes: `${fecha.slice(0, 7)}-01`,
    fecha,
    base: 'manual',
    rubro_id: randomUUID(),
    monto: 100,
  });

export const cosecha = (fecha: string, cambios: Fila = {}) =>
  insertar('cultivos.cosechas', {
    ...numerada(),
    ...lugar(),
    ciclo_id: randomUUID(),
    fecha,
    bodega_id: randomUUID(),
    documento_de_inventario_id: randomUUID(),
    costo_total: 0,
    valuacion: 'costo',
    ...cambios,
  });

export const perdida = (fecha: string) =>
  insertar('cultivos.perdidas', {
    ...numerada(),
    ...lugar(),
    ciclo_id: randomUUID(),
    fecha,
    causa: 'sequia',
    superficie_afectada_m_2: 1,
    monto: 1,
    soporte: 'ninguno',
  });

export const division = (fecha: string) =>
  insertar('cultivos.divisiones_de_ciclo', {
    ...lugar(),
    ciclo_de_origen_id: randomUUID(),
    ciclo_nuevo_id: randomUUID(),
    fecha,
    area_trasladada_m_2: 1,
    area_del_origen_m_2: 2,
    monto: 0,
  });

export const cierre = (fecha: string) =>
  insertar('cultivos.cierres_de_ciclo', {
    ...lugar(),
    ciclo_id: randomUUID(),
    fecha,
    costo_real: 0,
    costo_provisional: 0,
    perdidas: 0,
    diferencia: 0,
    ajustado: 0,
  });

export const filaDelAuxiliar = (datos: Fila) =>
  insertar('cultivos.costos_del_ciclo', { ...lugar(), origen_id: randomUUID(), ...datos });
