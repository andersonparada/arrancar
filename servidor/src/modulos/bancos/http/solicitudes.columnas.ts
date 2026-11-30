import type { Columna } from '../../core/intercambio/aplicacion/columnas.js';
import type {
  FilaDelReporteDeSolicitudes,
  ReporteDeSolicitudesDto,
} from '../aplicacion/dto/solicitud-detallada.dto.js';

/** Una fila del Excel de solicitudes de pago, con el tipo, el estado y las fechas ya en texto. */
export interface FilaExportadaDeSolicitud {
  numero: number;
  tipo: string;
  estado: string;
  fecha: string;
  cuentaBancariaNombre: string;
  cuentaDestinoNombre: string | null;
  beneficiario: string | null;
  monto: string;
  solicitadaPorNombre: string;
  solicitadaEn: string;
  aprobadores: string;
  resueltaPorNombre: string | null;
  resueltaEn: string | null;
  horasParaResolver: string | null;
  motivo: string | null;
}

const TIPOS = { cheque: 'Cheque', nota_de_debito: 'Nota de débito', transferencia: 'Transferencia' } as const;
const ESTADOS = {
  solicitada: 'Solicitada',
  aprobada: 'Aprobada',
  rechazada: 'Rechazada',
  cancelada: 'Cancelada',
} as const;

/** La hora de Guatemala, que es la que el usuario vio al pedir y resolver. */
const enGuatemala = (instante: string | null): string | null =>
  instante
    ? new Date(instante).toLocaleString('es-GT', {
        timeZone: 'America/Guatemala',
        dateStyle: 'short',
        timeStyle: 'short',
      })
    : null;

const aFilaExportada = (fila: FilaDelReporteDeSolicitudes): FilaExportadaDeSolicitud => ({
  numero: fila.numero,
  tipo: TIPOS[fila.tipo],
  estado: ESTADOS[fila.estado],
  fecha: fila.fecha,
  cuentaBancariaNombre: fila.cuentaBancariaNombre,
  cuentaDestinoNombre: fila.cuentaDestinoNombre,
  beneficiario: fila.beneficiario,
  monto: fila.monto,
  solicitadaPorNombre: fila.solicitadaPorNombre,
  solicitadaEn: enGuatemala(fila.solicitadaEn) ?? '',
  aprobadores: fila.aprobadores.join(', '),
  resueltaPorNombre: fila.resueltaPorNombre,
  resueltaEn: enGuatemala(fila.resueltaEn),
  horasParaResolver: fila.horasParaResolver === null ? null : String(fila.horasParaResolver),
  motivo: fila.motivo,
});

/** El reporte en filas planas para Excel: una por solicitud. */
export const aFilasExportadasDeSolicitudes = ({ filas }: ReporteDeSolicitudesDto) => filas.map(aFilaExportada);

/** Las columnas del Excel de solicitudes de pago: solo se exporta, nunca se importa. */
export const columnasDelReporteDeSolicitudes: Columna[] = [
  { clave: 'numero', titulo: 'Número', requerido: true, tipo: 'entero' },
  { clave: 'tipo', titulo: 'Tipo', requerido: true, tipo: 'texto' },
  { clave: 'estado', titulo: 'Estado', requerido: true, tipo: 'texto' },
  { clave: 'fecha', titulo: 'Fecha pedida', requerido: true, tipo: 'fecha' },
  { clave: 'cuentaBancariaNombre', titulo: 'Cuenta', requerido: true, tipo: 'texto' },
  { clave: 'cuentaDestinoNombre', titulo: 'Cuenta destino', requerido: false, tipo: 'texto' },
  { clave: 'beneficiario', titulo: 'Beneficiario', requerido: false, tipo: 'texto' },
  { clave: 'monto', titulo: 'Monto', requerido: true, tipo: 'decimal' },
  { clave: 'solicitadaPorNombre', titulo: 'Solicitó', requerido: true, tipo: 'texto' },
  { clave: 'solicitadaEn', titulo: 'Solicitada el', requerido: true, tipo: 'texto' },
  { clave: 'aprobadores', titulo: 'Aprobaron', requerido: false, tipo: 'texto' },
  { clave: 'resueltaPorNombre', titulo: 'Resolvió', requerido: false, tipo: 'texto' },
  { clave: 'resueltaEn', titulo: 'Resuelta el', requerido: false, tipo: 'texto' },
  { clave: 'horasParaResolver', titulo: 'Horas para resolver', requerido: false, tipo: 'texto' },
  { clave: 'motivo', titulo: 'Motivo', requerido: false, tipo: 'texto' },
];
