/**
 * Soporte de las pruebas de moneda de Cuentas por pagar: documentos y contraseñas en quetzales y en dólares sobre un
 * escenario que la prueba prepara en su `beforeAll` (por eso se pide como función).
 */
import { enTransaccionSegura } from '../../../core/compartido/pruebas/en-transaccion-segura.js';
import { contrasenaDocumentos } from './contrasena-documentos.tablas.js';
import { contrasenas } from './contrasenas.tablas.js';
import { documentos } from './documentos.tablas.js';
import {
  contextoDe,
  crearDocumentoDeLibro,
  documentoValido,
  errorDePostgres,
  type Escenario,
} from './escenario.soporte.js';

/** Un documento en dólares a Q7.70: Q112.00 de deuda, Q862.40 en libros. */
export const EN_DOLARES = {
  moneda: 'USD',
  tipoDeCambio: '7.70000000',
  fechaDelTipoDeCambio: '2026-03-10',
  totalEnQuetzales: '862.40',
  retencionesEnQuetzales: '0',
};

/** La restricción (o llave) que rechazó la operación, o `undefined` si entró. */
export const restriccion = async (operacion: Promise<unknown>) => (await errorDePostgres(operacion))?.constraint;

export function ayudantesDeMoneda(escenario: () => Escenario) {
  let secuencia = 0;
  const contexto = () => contextoDe(escenario(), escenario().empresaA1, escenario().cuentaA);

  async function crearDocumento(cambios: Record<string, unknown> = {}) {
    const e = escenario();
    const documentoId = await crearDocumentoDeLibro(contexto(), e.proveedorA);
    const valores = documentoValido(e, documentoId, cambios);
    const [fila] = await enTransaccionSegura(contexto(), (tx) => tx.insert(documentos).values(valores).returning());
    return fila!;
  }

  async function crearContrasena(moneda?: string) {
    const e = escenario();
    secuencia += 1;
    const valores = {
      empresaId: e.empresaA1,
      proveedorId: e.proveedorA,
      numero: secuencia,
      fecha: '2026-03-10',
      fechaDePago: '2026-04-10',
      ...(moneda ? { moneda } : {}),
    };
    const [fila] = await enTransaccionSegura(contexto(), (tx) => tx.insert(contrasenas).values(valores).returning());
    return fila!;
  }

  const meterEnContrasena = (contrasenaId: string, documentoId: string, moneda?: string) =>
    enTransaccionSegura(contexto(), (tx) =>
      tx.insert(contrasenaDocumentos).values({
        empresaId: escenario().empresaA1,
        proveedorId: escenario().proveedorA,
        contrasenaId,
        documentoId,
        ...(moneda ? { moneda } : {}),
      }),
    );

  return {
    contexto,
    crearDocumento,
    crearEnDolares: () => crearDocumento({ ...EN_DOLARES, total: '112' }),
    crearContrasena,
    meterEnContrasena,
    siguiente: () => ++secuencia,
  };
}
