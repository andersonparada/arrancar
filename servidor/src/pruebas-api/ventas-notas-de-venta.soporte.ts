/** Vender con certificador y pedir notas de débito o rebajas de esa venta (FEL-C12): lo que comparten sus pruebas. */
import { randomUUID } from 'node:crypto';
import { expect } from 'vitest';
import { MotorDePrueba } from './facturacion-fel-motor.soporte.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import type { EntornoApi } from './soporte/entorno-api.js';
import { trabajar } from './ventas-anular-certificada.soporte.js';
import {
  prepararConCertificador,
  sinSegundaPersonaEnLasRebajas,
  venderCertificada,
  type EscenarioConCertificador,
} from './ventas-con-certificador.soporte.js';
import { VENTAS } from './ventas-y-cobros.soporte.js';

export const notasDe = (ventaId: string) => `${VENTAS}/${ventaId}/notas`;

/** Lo que las notas dejaron en el libro, la cartera y las certificaciones. */
const rastroDeNotas = (ventaId: string) =>
  comoPropietario<Record<string, string | null>>(
    `select n.estado, c.origen, c.tipo_dte, l.tipo, l.total::text as total, l.iva::text as iva,
            d.clase as en_cartera, d.id as documento_id
       from cuentas_por_cobrar.notas_de_venta n
       left join cuentas_por_cobrar.certificaciones_fel c on c.id = n.certificacion_id
       left join libro_de_ventas.documentos l on l.id = c.documento_de_libro_id
       left join cuentas_por_cobrar.documentos d on d.id = n.documento_id
      where n.venta_id = $1 order by n.creado_en`,
    [ventaId],
  );

export function usarNotasDeVentaCertificada(entorno: EntornoApi) {
  let e: EscenarioConCertificador;
  let motor: MotorDePrueba;

  const dueno = () => e.cuenta.propietario;
  const contexto = async (ventaId: string) => (await dueno().get(notasDe(ventaId))).cuerpo;

  return {
    dueno,
    contexto,
    rastroDeNotas,
    async preparar(nombre: string) {
      e = await prepararConCertificador(entorno, nombre);
      await sinSegundaPersonaEnLasRebajas(entorno, e.cuenta.empresaId);
      return e;
    },
    motorNuevo: () => (motor = new MotorDePrueba()),
    async venderANit() {
      const respuesta = await venderCertificada(e, { clienteId: e.clienteId });
      expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(201);
      await trabajar(motor);
      return respuesta.cuerpo as { id: string; total: string };
    },
    async nota(ventaId: string, cambios: Record<string, unknown> = {}) {
      const { conceptoSugeridoId } = await contexto(ventaId);
      const comun = { clase: 'debito', monto: '56.00', motivo: 'Flete que no se cobró', interes: false };
      const claveDeIdempotencia = randomUUID();
      return { ...comun, conceptoDeIngresoId: conceptoSugeridoId, claveDeIdempotencia, ...cambios };
    },
  };
}
