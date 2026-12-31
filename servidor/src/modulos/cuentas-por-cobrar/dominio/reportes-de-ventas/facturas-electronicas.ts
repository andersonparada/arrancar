import { deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { esDeDiasAnteriores } from './anulaciones-de-dias-anteriores.js';
import type { AnulacionLeida, CertificacionLeida, EstadoDeAnulacionLeido } from './filas-de-facturas.js';
import {
  agrupar,
  diasEntre,
  dinero,
  entero,
  fecha,
  siNo,
  suma,
  texto,
  totalEntero,
  type CuerpoDeReporte,
  type SeccionDeReporte,
} from './reporte.js';
import { tiempoTranscurrido } from './tiempo-transcurrido.js';

const ESTADOS: Record<EstadoDeAnulacionLeido, string> = {
  en_tramite: 'Pedida: espera a la SAT',
  por_completar: 'Anulada en la SAT: falta terminar',
  hecho: 'Anulada',
  rechazado: 'La SAT no la anuló',
  sin_certificar: 'Anulada sin certificar',
};

const deDiasAnteriores = (a: AnulacionLeida) => esDeDiasAnteriores({ fecha: a.fechaDeLaVenta, hoy: a.pedidaEl });

interface Movimiento {
  usuarioId: string;
  usuario: string | null;
  caja: string;
}

const deQuienYDonde = ({ usuario, usuarioId, caja }: Movimiento) => `${usuario ?? ''}\u0000${usuarioId}\u0000${caja}`;

function filaDeUsuario(certificadas: readonly CertificacionLeida[], anuladas: readonly AnulacionLeida[]) {
  const { usuario, caja } = certificadas[0] ?? anuladas[0]!;
  const promedio = suma(anuladas, (a) => a.segundos) / anuladas.length;
  return {
    usuario,
    caja,
    certificadas: certificadas.filter((c) => c.documento === 'Factura').length,
    anulaciones: anuladas.length,
    anterior: anuladas.filter(deDiasAnteriores).length,
    promedio: anuladas.length ? tiempoTranscurrido(promedio) : null,
  };
}

function porUsuario(certificaciones: readonly CertificacionLeida[], anulaciones: readonly AnulacionLeida[]) {
  const certificadas = new Map(agrupar(certificaciones, deQuienYDonde));
  const anuladas = new Map(agrupar(anulaciones, deQuienYDonde));
  const claves = [...new Set([...certificadas.keys(), ...anuladas.keys()])].sort((a, b) => a.localeCompare(b, 'es'));
  return claves.map((clave) => filaDeUsuario(certificadas.get(clave) ?? [], anuladas.get(clave) ?? []));
}

const resumen = (filas: ReturnType<typeof porUsuario>): SeccionDeReporte => ({
  clave: 'por-usuario',
  titulo: 'Por usuario y caja',
  columnas: [
    texto('usuario', 'Usuario'),
    texto('caja', 'Caja'),
    entero('certificadas', 'Facturas que pidió'),
    entero('anulaciones', 'Anulaciones que pidió'),
    entero('anterior', 'De días anteriores'),
    texto('promedio', 'Promedio desde la venta hasta anular'),
  ],
  filas,
});

const COLUMNAS_DE_ANULACION = [
  fecha('pedidaEl', 'Se pidió'),
  fecha('fechaDeLaVenta', 'Fecha de la venta'),
  entero('dias', 'Días después'),
  texto('desdeLaVenta', 'Tiempo desde la venta'),
  texto('venta', 'Venta'),
  texto('factura', 'Factura'),
  texto('caja', 'Caja'),
  texto('vendio', 'Vendió'),
  texto('pidio', 'Pidió anular'),
  texto('autorizo', 'Autorizó'),
  siNo('autoaprobada', 'Autoaprobada'),
  texto('estado', 'Estado'),
  texto('motivo', 'Motivo'),
  dinero('total', 'Total'),
];

const anuladas = (anulaciones: readonly AnulacionLeida[]): SeccionDeReporte => ({
  clave: 'anulaciones',
  titulo: 'Anulaciones',
  columnas: COLUMNAS_DE_ANULACION,
  filas: anulaciones.map((a) => ({
    ...{ pedidaEl: a.pedidaEl, fechaDeLaVenta: a.fechaDeLaVenta, dias: diasEntre(a.fechaDeLaVenta, a.pedidaEl) },
    ...{ desdeLaVenta: tiempoTranscurrido(a.segundos), venta: a.venta, factura: a.factura, caja: a.caja },
    ...{ vendio: a.vendio, pidio: a.usuario, autorizo: a.autorizo, autoaprobada: a.autoaprobada },
    ...{ estado: ESTADOS[a.estado], motivo: a.motivo, total: deCentavos(a.totalCentavos) },
  })),
});

const certificadas = (certificaciones: readonly CertificacionLeida[]): SeccionDeReporte => ({
  clave: 'certificaciones',
  titulo: 'Certificaciones',
  columnas: [
    fecha('certificadaEl', 'Certificada'),
    fecha('fechaDeLaVenta', 'Fecha de la venta'),
    texto('desdeLaVenta', 'Tiempo desde la venta'),
    texto('documento', 'Documento'),
    texto('factura', 'Serie y número'),
    texto('venta', 'Venta'),
    texto('caja', 'Caja'),
    texto('pidio', 'Pidió'),
    texto('estado', 'Estado'),
  ],
  filas: certificaciones.map(({ segundos, usuario, usuarioId: _usuarioId, ...c }) => ({
    ...c,
    desdeLaVenta: tiempoTranscurrido(segundos),
    pidio: usuario,
  })),
});

/** «Facturas certificadas y anuladas»: quién, en qué caja y cuánto tardó desde la venta (FEL-C15). */
export function armarFacturasElectronicas(datos: {
  certificaciones: readonly CertificacionLeida[];
  anulaciones: readonly AnulacionLeida[];
}): CuerpoDeReporte {
  const { certificaciones, anulaciones } = datos;
  return {
    totales: [
      totalEntero('certificadas', 'Documentos certificados', certificaciones.length),
      totalEntero('anulaciones', 'Anulaciones', anulaciones.length),
      totalEntero('anterior', 'De días anteriores', anulaciones.filter(deDiasAnteriores).length),
      totalEntero('autoaprobadas', 'Autoaprobadas', anulaciones.filter((a) => a.autoaprobada).length),
    ],
    secciones: [
      resumen(porUsuario(certificaciones, anulaciones)),
      anuladas(anulaciones),
      certificadas(certificaciones),
    ],
  };
}
