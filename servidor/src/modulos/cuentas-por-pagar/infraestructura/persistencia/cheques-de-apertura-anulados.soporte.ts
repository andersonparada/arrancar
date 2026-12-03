/** Soporte de las pruebas de la bandeja: el cargo de un cheque de apertura anulado (origen nuevo de `documentos`). */
import { enTransaccionSegura } from '../../../core/compartido/pruebas/en-transaccion-segura.js';
import type { ContextoEmpresa } from '../../../core/compartido/aplicacion/contexto-empresa.js';
import { documentos } from './documentos.tablas.js';
import type { Escenario } from './escenario.soporte.js';
import { conEquivalentesDelDocumento } from './quetzales.soporte.js';

export type NuevoDocumento = typeof documentos.$inferInsert;

let secuencia = 0;

/** Un cargo de un cheque anulado: fuera del libro, sin retenciones y con el nombre por omisión de la bandeja. */
export function cargoValidoDeChequeAnulado(e: Escenario, cambios: Partial<NuevoDocumento> = {}): NuevoDocumento {
  secuencia += 1;
  return conEquivalentesDelDocumento({
    empresaId: e.empresaA1,
    origen: 'cheque_de_apertura_anulado',
    documentoId: null,
    numero: `Cheque ${secuencia} de apertura`,
    tipo: 'factura',
    proveedorId: e.proveedorA,
    fechaEmision: '2026-03-10',
    total: '500',
    vencimiento: '2026-03-10',
    estado: 'registrado',
    registradoEn: new Date(),
    registradoPor: e.usuarioId,
    ...cambios,
  });
}

/** Guarda ese cargo y lo devuelve. */
export async function cargoDeChequeAnulado(
  e: Escenario,
  contexto: ContextoEmpresa,
  cambios: Partial<NuevoDocumento> = {},
) {
  const valores = cargoValidoDeChequeAnulado(e, cambios);
  return (await enTransaccionSegura(contexto, (tx) => tx.insert(documentos).values(valores).returning()))[0]!;
}
