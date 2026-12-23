import { deCentavos } from '../../../core/compartido/dominio/centavos.js';
import type { AbonoFueraDeOrdenLeido, CobroAnuladoLeido, ContinuidadLeida, MovimientoLeido } from './filas-leidas.js';
import {
  agrupar,
  dinero,
  diasEntre,
  entero,
  fecha,
  suma,
  texto,
  totalDinero,
  totalEntero,
  type CuerpoDeReporte,
  type SeccionDeReporte,
} from './reporte.js';

const COLUMNAS_DE_MOVIMIENTO = [
  fecha('fecha', 'Fecha'),
  texto('numero', 'Número'),
  texto('caja', 'Caja'),
  texto('tipo', 'Tipo'),
  texto('concepto', 'Concepto'),
  texto('descripcion', 'Descripción'),
  texto('medio', 'Medio'),
  texto('registradoPor', 'Registró'),
  dinero('monto', 'Monto'),
];

const movimiento = ({ montoCentavos, ...m }: MovimientoLeido) => ({ ...m, monto: deCentavos(montoCentavos) });

const totalPorTipo = (movimientos: readonly MovimientoLeido[]): SeccionDeReporte => ({
  clave: 'por-tipo',
  titulo: 'Por tipo',
  columnas: [texto('tipo', 'Tipo'), entero('cantidad', 'Cantidad'), dinero('total', 'Total')],
  filas: agrupar(movimientos, (m) => m.tipo).map(([tipo, del]) => ({
    tipo,
    cantidad: del.length,
    total: deCentavos(suma(del, (m) => m.montoCentavos)),
  })),
});

/** «Movimientos de caja»: gastos, retiros, depósitos y los demás; lo anulado se lista y no suma (§15.1). */
export function armarMovimientos(movimientos: readonly MovimientoLeido[]): CuerpoDeReporte {
  const vigentes = movimientos.filter((m) => m.estado === 'vigente');
  return {
    totales: [totalEntero('movimientos', 'Movimientos vigentes', vigentes.length)],
    secciones: [
      totalPorTipo(vigentes),
      {
        clave: 'detalle',
        titulo: 'Detalle',
        columnas: [...COLUMNAS_DE_MOVIMIENTO, texto('confirmacion', 'Confirmación'), texto('estado', 'Estado')],
        filas: movimientos.map(movimiento),
      },
    ],
  };
}

/** «Efectivo en tránsito»: depósitos y traslados sin confirmar, con su antigüedad (§15.1, S-02). */
export function armarEfectivoEnTransito(movimientos: readonly MovimientoLeido[], hoy: string): CuerpoDeReporte {
  return {
    totales: [
      totalEntero('movimientos', 'Sin confirmar', movimientos.length),
      totalDinero(
        'total',
        'En tránsito',
        suma(movimientos, (m) => m.montoCentavos),
      ),
    ],
    secciones: [
      {
        clave: 'transito',
        titulo: 'Sin confirmar',
        columnas: [...COLUMNAS_DE_MOVIMIENTO, entero('dias', 'Días')],
        filas: movimientos.map((m) => ({ ...movimiento(m), dias: diasEntre(m.fecha, hoy) })),
      },
    ],
  };
}

const anulados = (cobros: readonly CobroAnuladoLeido[]): SeccionDeReporte => ({
  clave: 'anulados',
  titulo: 'Recibos anulados',
  columnas: [
    fecha('fechaDeAnulacion', 'Anulado'),
    fecha('fecha', 'Fecha del recibo'),
    texto('numero', 'Número'),
    texto('cliente', 'Cliente'),
    texto('forma', 'Forma'),
    texto('motivo', 'Motivo'),
    texto('registradoPor', 'Registró'),
    texto('anuladoPor', 'Anuló'),
    texto('autorizadoPor', 'Autorizó'),
    dinero('monto', 'Monto'),
  ],
  filas: cobros.map(({ montoCentavos, ...c }) => ({ ...c, monto: deCentavos(montoCentavos) })),
});

const fueraDeOrden = (abonos: readonly AbonoFueraDeOrdenLeido[]): SeccionDeReporte => ({
  clave: 'fuera-de-orden',
  titulo: 'Abonos fuera de antigüedad',
  columnas: [
    fecha('fecha', 'Fecha'),
    texto('recibo', 'Recibo'),
    texto('cliente', 'Cliente'),
    texto('documento', 'Aplicado a'),
    fecha('emisionDelDocumento', 'Emitido'),
    texto('documentoMasViejo', 'Había uno más viejo'),
    fecha('emisionDelMasViejo', 'Emitido el'),
    texto('registradoPor', 'Registró'),
    dinero('monto', 'Monto'),
  ],
  filas: abonos.map(({ montoCentavos, ...a }) => ({ ...a, monto: deCentavos(montoCentavos) })),
});

/** «Recibos anulados y abonos fuera de antigüedad»: para detectar jineteo (§6.3, S-08). */
export function armarRecibosAnulados(
  cobros: readonly CobroAnuladoLeido[],
  abonos: readonly AbonoFueraDeOrdenLeido[],
): CuerpoDeReporte {
  return {
    totales: [
      totalEntero('anulados', 'Recibos anulados', cobros.length),
      totalDinero(
        'totalAnulado',
        'Total anulado',
        suma(cobros, (c) => c.montoCentavos),
      ),
      totalEntero('fueraDeOrden', 'Abonos fuera de antigüedad', abonos.length),
    ],
    notas: ['Fuera de antigüedad: se aplicó a un documento habiendo otro más viejo que aún se debe.'],
    secciones: [anulados(cobros), fueraDeOrden(abonos)],
  };
}

const COLUMNAS_DE_CONTINUIDAD = [
  texto('numeracion', 'Numeración'),
  texto('prefijo', 'Prefijo'),
  entero('anio', 'Año'),
  entero('numeroInicial', 'Número inicial fijado'),
  entero('primero', 'Primero'),
  entero('ultimo', 'Último'),
  entero('emitidos', 'Emitidos'),
  entero('vigentes', 'Vigentes'),
  entero('anulados', 'Anulados'),
  entero('faltantes', 'Faltan'),
  texto('numerosFaltantes', 'Números que faltan'),
];

/** Continuidad de cada numeración de control: siempre completa, sin montos ni clientes (§25.10, SEG-NC4). */
export function armarContinuidad(numeraciones: readonly ContinuidadLeida[]): CuerpoDeReporte {
  return {
    totales: [
      totalEntero(
        'faltantes',
        'Números que faltan',
        suma(numeraciones, (n) => n.faltantes),
      ),
    ],
    secciones: [
      {
        clave: 'numeraciones',
        titulo: 'Numeraciones',
        columnas: COLUMNAS_DE_CONTINUIDAD,
        filas: numeraciones.map((n) => ({ ...n, numerosFaltantes: n.numerosFaltantes.join(', ') || null })),
      },
    ],
  };
}
